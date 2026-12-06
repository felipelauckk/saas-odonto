"use server";

import type { PostgrestError } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { subscriptionErrorMessage } from "@/lib/db-errors";
import { createClient } from "@/lib/supabase/server";
import { addDays, startOfWeek, timeToMinutes, weekdayOf, zonedToUtc } from "@/lib/timezone";
import { addMonths } from "@/lib/installments";
import { randomUUID } from "node:crypto";

import { fitsWaitlist, seriesDates } from "./advanced";
import { utcToZoned } from "@/lib/timezone";
import { getSessionContext } from "@/features/tenancy/queries";

import { sendAppointmentReminder } from "@/features/messaging/service";
import { financialStatus, type PatientFinancialStatus } from "@/features/finance/patient-status";

import { clipToDay, freeMinutesByDay, groupByPeriod, OUTSIDE_HOURS, slotStarts, weekDays, type DayFree, type Range, type SlotGroup } from "./free-slots";
import { commitmentDates } from "./commitments";
import { appointmentSchema, commitmentSchema, commitmentScopes, moveAppointmentSchema, slotsQuerySchema, statusSchema, weekFreeQuerySchema, type CommitmentScope } from "./schemas";

type Result = { error?: string; id?: string };

const AGENDA_PATH = "/agenda";

/** Mensagem clara para conflitos e bloqueios vindos do banco. */
function agendaError(error: PostgrestError): string {
  const blocked = subscriptionErrorMessage(error);
  if (blocked) return blocked;
  if (error.code === "23P01") {
    return error.message.includes("chair")
      ? "A cadeira já está ocupada nesse horário."
      : "O profissional já tem consulta nesse horário.";
  }
  if (error.code === "OB001" || error.code === "OA001") return error.message;
  if (error.code === "42501") return "Você não tem permissão para mexer nesta agenda.";
  if (error.code === "23503") return "Algum item escolhido não existe mais. Recarregue a página.";
  return "Não foi possível salvar. Tente novamente.";
}

async function activeContext() {
  const session = await getSessionContext();
  if (!session?.clinic || !session.activeUnit) return null;
  return { session, clinicId: session.clinic.id, unitId: session.activeUnit.id, supabase: await createClient() };
}

function interval(date: string, time: string, durationMin: number) {
  const startsAt = zonedToUtc(date, time);
  const endsAt = new Date(startsAt.getTime() + durationMin * 60_000);
  return { starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString() };
}

async function setTags(supabase: Awaited<ReturnType<typeof createClient>>, clinicId: string, appointmentId: string, tagIds: string[] | undefined) {
  if (!tagIds) return;
  await supabase.from("appointment_tag_links").delete().eq("appointment_id", appointmentId);
  if (tagIds.length) {
    await supabase.from("appointment_tag_links").insert(tagIds.map((tag_id) => ({ appointment_id: appointmentId, tag_id, clinic_id: clinicId })));
  }
}

type ProcedureRow = z.output<typeof appointmentSchema>["procedures"][number];

/** Troca a lista de procedimentos da consulta (na ordem escolhida). */
async function setProcedures(supabase: Awaited<ReturnType<typeof createClient>>, clinicId: string, appointmentId: string, procedures: ProcedureRow[]) {
  await supabase.from("appointment_procedures").delete().eq("appointment_id", appointmentId);
  if (!procedures.length) return null;
  const { error } = await supabase.from("appointment_procedures").insert(
    procedures.map((p, position) => ({
      clinic_id: clinicId,
      appointment_id: appointmentId,
      procedure_id: p.procedureId,
      description: p.description,
      treatment_item_id: p.treatmentItemId,
      tooth: p.tooth,
      faces: p.faces?.length ? p.faces : null,
      position,
    })),
  );
  return error;
}

/** "Pedir confirmação: enviar agora": manda o lembrete com o botão Confirmar sem contar como o da véspera. */
async function requestConfirmation(appointmentId: string): Promise<string> {
  const result = await sendAppointmentReminder(appointmentId, { markSent: false });
  if (result.status === "failed") return `Não deu para pedir a confirmação: ${result.error ?? "veja o motivo em Configurações → Mensagens"}.`;
  return result.status === "simulated" ? "Pedido de confirmação registrado (envio simulado: WhatsApp não configurado)." : "Pedido de confirmação enviado pelo WhatsApp.";
}

type SaveResult = Result & { failed?: { date: string; reason: string }[]; created?: number; notice?: string };

export async function saveAppointment(input: z.input<typeof appointmentSchema>): Promise<SaveResult> {
  const parsed = appointmentSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const ctx = await activeContext();
  if (!ctx) return { error: "Sessão expirada. Entre novamente." };

  const { id, patientId, professionalId, chairId, procedures, date, time, durationMin, type, notes, tagIds, repeat, repeatCount, reminderMode } = parsed.data;
  // Dentista não envia mensagens (mesma regra do "Enviar lembrete").
  const confirmationMode = parsed.data.confirmationMode === "now" && ctx.session.clinic?.role === "dentist" ? "auto" : parsed.data.confirmationMode;
  // procedure_id fica só por compatibilidade: a lista vai para appointment_procedures.
  const row = { professional_id: professionalId, chair_id: chairId, type, notes, confirmation_mode: confirmationMode, reminder_mode: reminderMode };

  if (id) {
    const { data: before } = await ctx.supabase.from("appointments").select("confirmation_mode").eq("id", id).maybeSingle();
    const { data, error } = await ctx.supabase.from("appointments").update({ ...row, ...interval(date, time, durationMin), reschedule_requested_at: null }).eq("id", id).select("id");
    if (error) return { error: agendaError(error) };
    if (!data.length) return { error: "Consulta não encontrada ou sem permissão." };
    await setTags(ctx.supabase, ctx.clinicId, id, tagIds);
    const procError = await setProcedures(ctx.supabase, ctx.clinicId, id, procedures);
    // Só pede de novo se "enviar agora" acabou de ser escolhido.
    const notice = confirmationMode === "now" && before?.confirmation_mode !== "now" ? await requestConfirmation(id) : undefined;
    revalidatePath(AGENDA_PATH);
    if (procError) return { id, error: "A consulta foi salva, mas os procedimentos não. Abra e tente de novo." };
    return { id, notice };
  }

  // Série: cada data é marcada separadamente; as que conflitam ficam de fora.
  const dates = repeat && repeatCount ? seriesDates(date, repeat, repeatCount) : [date];
  const seriesId = dates.length > 1 ? randomUUID() : null;
  const failed: { date: string; reason: string }[] = [];
  let firstId: string | undefined;
  let procFailed = false;
  for (const day of dates) {
    const { data, error } = await ctx.supabase
      .from("appointments")
      .insert({ ...row, ...interval(day, time, durationMin), clinic_id: ctx.clinicId, unit_id: ctx.unitId, patient_id: patientId, created_by: ctx.session.user.id, series_id: seriesId })
      .select("id")
      .single();
    if (error) {
      failed.push({ date: day, reason: agendaError(error) });
      continue;
    }
    firstId ??= data.id;
    await setTags(ctx.supabase, ctx.clinicId, data.id, tagIds);
    if (await setProcedures(ctx.supabase, ctx.clinicId, data.id, procedures)) procFailed = true;
  }
  if (!firstId) {
    revalidatePath(AGENDA_PATH);
    return { error: failed[0]?.reason ?? "Não foi possível marcar.", failed };
  }
  // Na série, o pedido de confirmação vai só para a primeira consulta.
  const notice = confirmationMode === "now" ? await requestConfirmation(firstId) : undefined;
  revalidatePath(AGENDA_PATH);
  if (procFailed) return { id: firstId, failed, created: dates.length - failed.length, error: "A consulta foi marcada, mas os procedimentos não. Abra e tente de novo." };
  return { id: firstId, failed, created: dates.length - failed.length, notice };
}

// Grade de horários livres ----------------------------------------------------------------

export type SlotsResult = {
  groups: SlotGroup[];
  hasSchedule: boolean;
  /** Faixa mostrada na grade (expediente do dia ou 6h–22h), em minutos. */
  window?: { startMin: number; endMin: number };
  error?: string;
};

/** Horários livres do profissional no dia (a cada 15 min), lidos com a sessão do usuário. */
export async function loadFreeSlots(input: z.input<typeof slotsQuerySchema>): Promise<SlotsResult> {
  const parsed = slotsQuerySchema.safeParse(input);
  if (!parsed.success) return { groups: [], hasSchedule: false, error: "Dados inválidos." };
  const ctx = await activeContext();
  if (!ctx) return { groups: [], hasSchedule: false, error: "Sessão expirada. Entre novamente." };
  const { professionalId, date, durationMin, excludeId, outsideHours } = parsed.data;

  const dayStart = zonedToUtc(date, "00:00");
  const dayEnd = zonedToUtc(addDays(date, 1), "00:00");
  let apptQuery = ctx.supabase
    .from("appointments")
    .select("id, starts_at, ends_at")
    .eq("professional_id", professionalId)
    .not("status", "in", "(canceled,no_show)")
    .lt("starts_at", dayEnd.toISOString())
    .gt("ends_at", dayStart.toISOString());
  if (excludeId) apptQuery = apptQuery.neq("id", excludeId);
  const [schedulesRes, apptRes, blocksRes] = await Promise.all([
    ctx.supabase.from("professional_schedules").select("start_time, end_time").eq("unit_id", ctx.unitId).eq("professional_id", professionalId).eq("weekday", weekdayOf(date)),
    apptQuery,
    ctx.supabase
      .from("schedule_blocks")
      .select("starts_at, ends_at")
      .eq("unit_id", ctx.unitId)
      // Evento é só lembrete: não ocupa o horário.
      .eq("kind", "block")
      .or(`professional_id.is.null,professional_id.eq.${professionalId}`)
      .lt("starts_at", dayEnd.toISOString())
      .gt("ends_at", dayStart.toISOString()),
  ]);
  if (schedulesRes.error || apptRes.error || blocksRes.error) return { groups: [], hasSchedule: false, error: "Não foi possível carregar os horários." };

  const busy = [...(apptRes.data ?? []), ...(blocksRes.data ?? [])]
    .map((b) => clipToDay(Date.parse(b.starts_at), Date.parse(b.ends_at), dayStart.getTime()))
    .filter((b): b is Range => b !== null);
  const working = (schedulesRes.data ?? []).map((s) => ({ startMin: timeToMinutes(s.start_time.slice(0, 5)), endMin: timeToMinutes(s.end_time.slice(0, 5)) }));
  const now = utcToZoned(new Date());
  const starts = slotStarts({
    windows: outsideHours ? [OUTSIDE_HOURS] : working,
    busy,
    durationMin,
    stepMin: 15,
    // Hoje: o que já passou não é oferecido.
    earliestMin: now.date === date ? now.minutes : now.date > date ? Infinity : undefined,
  });
  const windows = outsideHours || !working.length ? [OUTSIDE_HOURS] : working;
  return {
    groups: groupByPeriod(starts),
    hasSchedule: working.length > 0,
    window: { startMin: Math.min(...windows.map((w) => w.startMin)), endMin: Math.max(...windows.map((w) => w.endMin)) },
  };
}

export type WeekFreeResult = { days: DayFree[]; error?: string };

/** Tempo livre do profissional em cada dia da semana da data (uma consulta por tabela). */
export async function loadWeekFree(input: z.input<typeof weekFreeQuerySchema>): Promise<WeekFreeResult> {
  const parsed = weekFreeQuerySchema.safeParse(input);
  if (!parsed.success) return { days: [], error: "Dados inválidos." };
  const ctx = await activeContext();
  if (!ctx) return { days: [], error: "Sessão expirada. Entre novamente." };
  const { professionalId, date, excludeId } = parsed.data;

  const monday = startOfWeek(date);
  const from = zonedToUtc(monday, "00:00").toISOString();
  const to = zonedToUtc(addDays(monday, 7), "00:00").toISOString();
  let apptQuery = ctx.supabase
    .from("appointments")
    .select("id, starts_at, ends_at, status")
    .eq("professional_id", professionalId)
    .not("status", "in", "(canceled,no_show)")
    .lt("starts_at", to)
    .gt("ends_at", from);
  if (excludeId) apptQuery = apptQuery.neq("id", excludeId);
  const [schedulesRes, apptRes, blocksRes] = await Promise.all([
    ctx.supabase.from("professional_schedules").select("weekday, start_time, end_time").eq("unit_id", ctx.unitId).eq("professional_id", professionalId),
    apptQuery,
    ctx.supabase
      .from("schedule_blocks")
      .select("starts_at, ends_at, kind")
      .eq("unit_id", ctx.unitId)
      .eq("kind", "block")
      .or(`professional_id.is.null,professional_id.eq.${professionalId}`)
      .lt("starts_at", to)
      .gt("ends_at", from),
  ]);
  if (schedulesRes.error || apptRes.error || blocksRes.error) return { days: [], error: "Não foi possível carregar a semana." };

  const schedules = (schedulesRes.data ?? []).map((s) => ({
    weekday: s.weekday,
    startMin: timeToMinutes(s.start_time.slice(0, 5)),
    endMin: timeToMinutes(s.end_time.slice(0, 5)),
  }));
  const busy = [
    ...(apptRes.data ?? []).map((a) => ({ startsAt: a.starts_at, endsAt: a.ends_at, status: a.status })),
    ...(blocksRes.data ?? []).map((b) => ({ startsAt: b.starts_at, endsAt: b.ends_at, kind: b.kind })),
  ];
  const now = utcToZoned(new Date());
  return { days: freeMinutesByDay({ days: weekDays(date, schedules), schedules, busy, now }) };
}

// Dados do paciente para a consulta ----------------------------------------------------------

export type PlanItemOption = { id: string; procedureId: string | null; name: string; tooth: number | null; faces: string[]; durationMin: number };
export type AppointmentPatientInfo = {
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  alerts: { label: string; details: string | null }[];
  firstVisit: boolean;
  planItems: PlanItemOption[];
};

/** Contato, alerta da anamnese, "primeira vez" e itens do plano aprovado ainda não feitos nem agendados. */
export async function loadAppointmentPatient(patientId: string, appointmentId?: string | null): Promise<AppointmentPatientInfo | null> {
  if (!z.uuid().safeParse(patientId).success) return null;
  const supabase = await createClient();
  const [patientRes, alertsRes, visitsRes, itemsRes] = await Promise.all([
    supabase.from("patients").select("phone, whatsapp, email").eq("id", patientId).maybeSingle(),
    supabase.rpc("patient_alerts", { _patient_id: patientId }),
    supabase.from("appointments").select("id", { count: "exact", head: true }).eq("patient_id", patientId).in("status", ["arrived", "in_progress", "done"]),
    supabase
      .from("treatment_items")
      .select(
        "id, procedure_id, description, tooth, faces, position, sessions_planned, procedures(duration_min), treatment_plans!inner(patient_id, status, approved_at), appointment_procedures(appointment_id, appointments(status)), plan_item_sessions(appointment_id, done_at)",
      )
      .eq("treatment_plans.patient_id", patientId)
      .in("treatment_plans.status", ["approved", "partially_approved"])
      .eq("status", "approved"),
  ]);
  if (!patientRes.data) return null;
  // Sessões já usadas fora desta consulta: as reservadas/feitas (P6) ou, nas consultas antigas, as que seguem de pé.
  const used = (i: NonNullable<typeof itemsRes.data>[number]) =>
    Math.max(
      i.plan_item_sessions.filter((s) => s.appointment_id !== appointmentId).length,
      i.appointment_procedures.filter((ap) => ap.appointment_id !== appointmentId && ap.appointments && !["canceled", "no_show"].includes(ap.appointments.status)).length,
    );
  const planItems = (itemsRes.data ?? [])
    // Todas as sessões já agendadas ou feitas: não oferece de novo.
    .filter((i) => used(i) < i.sessions_planned)
    .sort((a, b) => (a.treatment_plans.approved_at ?? "").localeCompare(b.treatment_plans.approved_at ?? "") || a.position - b.position)
    // Item escrito à mão (sem procedimento cadastrado) vem sem duração: a escolhida fica.
    .map((i) => ({
      id: i.id,
      procedureId: i.procedure_id,
      name: i.sessions_planned > 1 ? `${i.description} (sessão ${used(i) + 1} de ${i.sessions_planned})` : i.description,
      tooth: i.tooth,
      faces: i.faces,
      durationMin: i.procedures?.duration_min ?? 0,
    }));
  return {
    phone: patientRes.data.phone,
    whatsapp: patientRes.data.whatsapp,
    email: patientRes.data.email,
    alerts: (alertsRes.data ?? []) as AppointmentPatientInfo["alerts"],
    firstVisit: (visitsRes.count ?? 0) === 0,
    planItems,
  };
}

/** Arrastar na grade: muda o horário (mantém a duração) e, se for o caso, o profissional ou a cadeira. */
export async function moveAppointment(input: z.input<typeof moveAppointmentSchema>): Promise<Result> {
  const parsed = moveAppointmentSchema.safeParse(input);
  if (!parsed.success) return { error: "Dados inválidos." };
  const ctx = await activeContext();
  if (!ctx) return { error: "Sessão expirada. Entre novamente." };

  const { id, date, time, professionalId, chairId } = parsed.data;
  const { data: current } = await ctx.supabase
    .from("appointments")
    .select("starts_at, ends_at")
    .eq("id", id)
    .maybeSingle();
  if (!current) return { error: "Consulta não encontrada." };

  const duration = (new Date(current.ends_at).getTime() - new Date(current.starts_at).getTime()) / 60_000;
  const { data, error } = await ctx.supabase
    .from("appointments")
    .update({
      ...interval(date, time, duration),
      // Remarcada pela clínica: o pedido de remarcação do portal está atendido.
      reschedule_requested_at: null,
      ...(professionalId ? { professional_id: professionalId } : {}),
      ...(chairId !== undefined ? { chair_id: chairId } : {}),
    })
    .eq("id", id)
    .select("id");
  if (error) return { error: agendaError(error) };
  if (!data.length) return { error: "Sem permissão para remarcar esta consulta." };

  revalidatePath(AGENDA_PATH);
  return { id };
}

export async function setAppointmentStatus(input: z.input<typeof statusSchema>): Promise<Result> {
  const parsed = statusSchema.safeParse(input);
  if (!parsed.success) return { error: "Status inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointments")
    .update({
      status: parsed.data.status,
      ...(parsed.data.status === "canceled" ? { cancel_reason: parsed.data.cancelReason ?? null, cancel_note: parsed.data.cancelNote || null } : {}),
    })
    .eq("id", parsed.data.id)
    .select("id, patient_id");
  if (error) return { error: agendaError(error) };
  if (!data.length) return { error: "Sem permissão para alterar esta consulta." };

  revalidatePath(AGENDA_PATH);
  revalidatePath(`/pacientes/${data[0]!.patient_id}/agendamentos`);
  return { id: parsed.data.id };
}

// Compromissos (bloqueios e eventos) -------------------------------------------------------

type Supabase = Awaited<ReturnType<typeof createClient>>;

function commitmentInterval(date: string, allDay: boolean, startTime: string, endTime: string) {
  const startsAt = zonedToUtc(date, allDay ? "00:00" : startTime);
  const endsAt = allDay || endTime === "24:00" ? zonedToUtc(addDays(date, 1), "00:00") : zonedToUtc(date, endTime);
  return { starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString() };
}

/** Consultas de pé que cruzam algum dos intervalos (do profissional, ou de qualquer um na clínica toda). */
async function busyAppointments(supabase: Supabase, unitId: string, professionalId: string | null, intervals: { starts_at: string; ends_at: string }[]) {
  if (!intervals.length) return [];
  const from = intervals.reduce((m, i) => (i.starts_at < m ? i.starts_at : m), intervals[0]!.starts_at);
  const to = intervals.reduce((m, i) => (i.ends_at > m ? i.ends_at : m), intervals[0]!.ends_at);
  let q = supabase
    .from("appointments")
    .select("starts_at, ends_at")
    .eq("unit_id", unitId)
    .not("status", "in", "(canceled,no_show)")
    .lt("starts_at", to)
    .gt("ends_at", from);
  if (professionalId) q = q.eq("professional_id", professionalId);
  const { data } = await q;
  return data ?? [];
}

const overlaps = (a: { starts_at: string; ends_at: string }, b: { starts_at: string; ends_at: string }) =>
  Date.parse(a.starts_at) < Date.parse(b.ends_at) && Date.parse(a.ends_at) > Date.parse(b.starts_at);

function blockError(error: PostgrestError): string {
  const blocked = subscriptionErrorMessage(error);
  if (blocked) return blocked;
  if (error.code === "42501") return "Você só pode mexer na sua própria agenda.";
  return "Não foi possível salvar o compromisso.";
}

export type CommitmentResult = Result & { created?: number; updated?: number; skipped?: string[] };

/**
 * Cria (com repetição) ou edita um compromisso. Bloqueio que cairia em cima de
 * consulta não é criado nem movido: a data volta em `skipped`.
 */
export async function saveCommitment(input: z.input<typeof commitmentSchema>): Promise<CommitmentResult> {
  const parsed = commitmentSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const ctx = await activeContext();
  if (!ctx) return { error: "Sessão expirada. Entre novamente." };
  const d = parsed.data;
  const fields = { title: d.title, notes: d.notes, kind: d.kind, all_day: d.allDay, professional_id: d.professionalId };

  if (d.id) {
    const { data: current } = await ctx.supabase.from("schedule_blocks").select("id, unit_id, series_id, starts_at").eq("id", d.id).maybeSingle();
    if (!current) return { error: "Compromisso não encontrado." };
    let targets: { id: string; starts_at: string }[] = [{ id: current.id, starts_at: current.starts_at }];
    if (current.series_id && d.scope !== "one") {
      let q = ctx.supabase.from("schedule_blocks").select("id, starts_at").eq("series_id", current.series_id).order("starts_at");
      if (d.scope === "following") q = q.gte("starts_at", current.starts_at);
      const { data } = await q;
      targets = data ?? targets;
    }
    // Cada ocorrência fica no seu dia; só "Só este" muda a data.
    const planned = targets.map((t) => {
      const day = d.scope === "one" || !current.series_id ? d.date : utcToZoned(t.starts_at).date;
      return { id: t.id, date: day, ...commitmentInterval(day, d.allDay, d.startTime, d.endTime) };
    });
    const busy = d.kind === "block" ? await busyAppointments(ctx.supabase, current.unit_id, d.professionalId, planned) : [];
    const skipped: string[] = [];
    let updated = 0;
    for (const p of planned) {
      if (busy.some((a) => overlaps(a, p))) {
        skipped.push(p.date);
        continue;
      }
      const { data, error } = await ctx.supabase.from("schedule_blocks").update({ ...fields, starts_at: p.starts_at, ends_at: p.ends_at }).eq("id", p.id).select("id");
      if (error) return { error: blockError(error), updated, skipped };
      updated += data.length;
    }
    revalidatePath(AGENDA_PATH);
    if (!updated && !skipped.length) return { error: "Sem permissão para alterar este compromisso." };
    return { updated, skipped };
  }

  const dates = commitmentDates(d.date, d.repeat, { until: d.until, count: d.count });
  const planned = dates.map((date) => ({ date, ...commitmentInterval(date, d.allDay, d.startTime, d.endTime) }));
  const busy = d.kind === "block" ? await busyAppointments(ctx.supabase, ctx.unitId, d.professionalId, planned) : [];
  const skipped = planned.filter((p) => busy.some((a) => overlaps(a, p))).map((p) => p.date);
  const rows = planned
    .filter((p) => !skipped.includes(p.date))
    .map((p) => ({
      ...fields,
      clinic_id: ctx.clinicId,
      unit_id: ctx.unitId,
      starts_at: p.starts_at,
      ends_at: p.ends_at,
      created_by: ctx.session.user.id,
    }));
  if (!rows.length) return { error: skipped.length === 1 ? "Já tem consulta nesse horário. Desmarque ou mude o horário antes de bloquear." : "Todas as datas já têm consulta nesse horário.", skipped };
  const seriesId = rows.length > 1 ? randomUUID() : null;
  const { error } = await ctx.supabase.from("schedule_blocks").insert(rows.map((r) => ({ ...r, series_id: seriesId })));
  if (error) return { error: blockError(error) };
  revalidatePath(AGENDA_PATH);
  return { created: rows.length, skipped };
}

/** Exclui um compromisso; numa série, só este, este e os próximos ou todos. */
export async function deleteCommitment(id: string, scope: CommitmentScope = "one"): Promise<Result & { deleted?: number }> {
  if (!z.uuid().safeParse(id).success || !commitmentScopes.includes(scope)) return { error: "Compromisso inválido." };
  const supabase = await createClient();
  const { data: current } = await supabase.from("schedule_blocks").select("id, series_id, starts_at").eq("id", id).maybeSingle();
  if (!current) return { error: "Compromisso não encontrado." };
  let q = supabase.from("schedule_blocks").delete();
  if (!current.series_id || scope === "one") q = q.eq("id", id);
  else {
    q = q.eq("series_id", current.series_id);
    if (scope === "following") q = q.gte("starts_at", current.starts_at);
  }
  const { data, error } = await q.select("id");
  if (error || !data.length) return { error: "Não foi possível excluir o compromisso." };
  revalidatePath(AGENDA_PATH);
  return { deleted: data.length };
}

export type PatientOption = { id: string; name: string; detail: string | null };

/** Busca rápida de pacientes ativos para marcar consulta. */
export async function findPatients(query: string): Promise<PatientOption[]> {
  const q = z.string().trim().max(100).catch("").parse(query);
  if (q.length < 2) return [];
  const supabase = await createClient();
  const { data } = await supabase.rpc("search_patients", { _query: q, _status: "active", _limit: 8 });
  return (data ?? []).map((p) => ({
    id: p.id,
    name: p.full_name,
    detail: p.whatsapp ?? p.phone ?? null,
  }));
}

const quickPatientSchema = z.object({
  fullName: z.string().trim().min(3, "Informe o nome completo.").max(160),
  phone: z
    .string()
    .transform((v) => v.replace(/\D/g, ""))
    .refine((d) => d === "" || /^[1-9]{2}9?\d{8}$/.test(d), "Telefone inválido. Use DDD + número.")
    .transform((d) => d || null),
});

/** Cadastro mínimo (nome e telefone) direto da agenda. O resto se completa na ficha. */
export async function quickCreatePatient(input: z.input<typeof quickPatientSchema>): Promise<Result & { option?: PatientOption }> {
  const parsed = quickPatientSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const ctx = await activeContext();
  if (!ctx) return { error: "Sessão expirada. Entre novamente." };

  const { data, error } = await ctx.supabase
    .from("patients")
    .insert({
      clinic_id: ctx.clinicId,
      full_name: parsed.data.fullName,
      phone: parsed.data.phone,
      whatsapp: parsed.data.phone,
    })
    .select("id, full_name, phone")
    .single();
  if (error) return { error: "Não foi possível cadastrar o paciente." };

  revalidatePath("/pacientes");
  return { id: data.id, option: { id: data.id, name: data.full_name, detail: data.phone } };
}

// Alerta de retorno ---------------------------------------------------------------------------

const returnSchema = z.object({
  patientId: z.uuid(),
  months: z.number().int().min(1).max(60),
  reason: z.string().trim().min(2).max(160),
  professionalId: z.uuid().nullable(),
  procedureId: z.uuid().nullable(),
  sourceAppointmentId: z.uuid().nullable(),
});

export async function createReturn(input: z.input<typeof returnSchema>): Promise<Result> {
  const parsed = returnSchema.safeParse(input);
  if (!parsed.success) return { error: "Dados do retorno inválidos." };
  const ctx = await activeContext();
  if (!ctx) return { error: "Sessão expirada." };
  const d = parsed.data;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const { error } = await ctx.supabase.from("patient_returns").insert({
    clinic_id: ctx.clinicId,
    patient_id: d.patientId,
    professional_id: d.professionalId,
    procedure_id: d.procedureId,
    reason: d.reason,
    due_date: addMonths(today, d.months),
    source_appointment_id: d.sourceAppointmentId,
    created_by: ctx.session.user.id,
  });
  if (error) return { error: agendaError(error) };
  revalidatePath("/agenda/retornos");
  return {};
}

export async function setReturnStatus(returnId: string, status: "dismissed" | "done"): Promise<Result> {
  if (!z.uuid().safeParse(returnId).success) return { error: "Retorno inválido." };
  const supabase = await createClient();
  const { error } = await supabase.from("patient_returns").update({ status }).eq("id", returnId);
  if (error) return { error: agendaError(error) };
  revalidatePath("/agenda/retornos");
  return {};
}

// Lista de espera -----------------------------------------------------------------------------

const waitSchema = z.object({
  patientId: z.uuid(),
  professionalId: z.uuid().nullable(),
  period: z.enum(["any", "morning", "afternoon", "evening"]),
  notes: z.string().trim().max(300).optional(),
});

export async function addToWaitlist(input: z.input<typeof waitSchema>): Promise<Result> {
  const parsed = waitSchema.safeParse(input);
  if (!parsed.success) return { error: "Dados inválidos." };
  const ctx = await activeContext();
  if (!ctx) return { error: "Sessão expirada." };
  const { error } = await ctx.supabase.from("waitlist").insert({
    clinic_id: ctx.clinicId,
    unit_id: ctx.unitId,
    patient_id: parsed.data.patientId,
    professional_id: parsed.data.professionalId,
    period: parsed.data.period,
    notes: parsed.data.notes || null,
    created_by: ctx.session.user.id,
  });
  if (error) return { error: agendaError(error) };
  revalidatePath("/agenda/espera");
  return {};
}

export async function removeFromWaitlist(entryId: string): Promise<Result> {
  if (!z.uuid().safeParse(entryId).success) return { error: "Inválido." };
  const supabase = await createClient();
  const { error } = await supabase.from("waitlist").update({ status: "removed" }).eq("id", entryId);
  if (error) return { error: agendaError(error) };
  revalidatePath("/agenda/espera");
  return {};
}

/** Encaixa alguém da lista de espera no horário de uma consulta desmarcada. */
export async function fillFromWaitlist(entryId: string, canceledAppointmentId: string): Promise<Result> {
  if (!z.uuid().safeParse(entryId).success || !z.uuid().safeParse(canceledAppointmentId).success) return { error: "Inválido." };
  const ctx = await activeContext();
  if (!ctx) return { error: "Sessão expirada." };
  const [{ data: entry }, { data: slot }] = await Promise.all([
    ctx.supabase.from("waitlist").select("id, patient_id, status").eq("id", entryId).maybeSingle(),
    ctx.supabase.from("appointments").select("unit_id, professional_id, chair_id, starts_at, ends_at, type").eq("id", canceledAppointmentId).maybeSingle(),
  ]);
  if (!entry || entry.status !== "waiting" || !slot) return { error: "Não foi possível encaixar." };
  const { data, error } = await ctx.supabase
    .from("appointments")
    .insert({
      clinic_id: ctx.clinicId,
      unit_id: slot.unit_id,
      patient_id: entry.patient_id,
      professional_id: slot.professional_id,
      chair_id: slot.chair_id,
      starts_at: slot.starts_at,
      ends_at: slot.ends_at,
      created_by: ctx.session.user.id,
    })
    .select("id")
    .single();
  if (error) return { error: agendaError(error) };
  await ctx.supabase.from("waitlist").update({ status: "scheduled", appointment_id: data.id }).eq("id", entryId);
  revalidatePath(AGENDA_PATH);
  revalidatePath("/agenda/espera");
  return { id: data.id };
}

/** Quem da lista de espera cabe no horário de uma consulta (para encaixe após desmarcação). */
export async function findWaitlistMatches(appointmentId: string): Promise<{ id: string; patientName: string; notes: string | null }[]> {
  if (!z.uuid().safeParse(appointmentId).success) return [];
  const supabase = await createClient();
  const [{ data: appt }, { data: entries }] = await Promise.all([
    supabase.from("appointments").select("unit_id, professional_id, starts_at").eq("id", appointmentId).maybeSingle(),
    supabase.from("waitlist").select("id, unit_id, professional_id, period, notes, patients(full_name)").eq("status", "waiting").order("created_at"),
  ]);
  if (!appt) return [];
  const slot = { professionalId: appt.professional_id, unitId: appt.unit_id, startMin: utcToZoned(appt.starts_at).minutes };
  return (entries ?? [])
    .filter((e) => fitsWaitlist({ professionalId: e.professional_id, unitId: e.unit_id, period: e.period }, slot))
    .map((e) => ({ id: e.id, patientName: e.patients?.full_name ?? "", notes: e.notes }));
}

// Cartão da consulta (P3) -----------------------------------------------------------------

export type AppointmentCardData = {
  patient: { birthDate: string | null; phone: string | null; whatsapp: string | null; referredBy: string | null };
  alerts: { label: string; details: string | null }[];
  returnOverdue: boolean;
  createdByName: string | null;
  createdAt: string;
  confirmedAt: string | null;
  confirmedByWhatsApp: boolean;
  arrivedAt: string | null;
  /** null para quem não opera o financeiro (dentista). */
  finance: { status: PatientFinancialStatus; paymentMethods: { id: string; name: string; fee_percent: number }[]; creditCents: number } | null;
  /** Gestão e sem evolução ligada. */
  canDelete: boolean;
};

/** Dados do cartão que a grade não traz: lidos ao abrir, com a sessão do usuário. */
export async function loadAppointmentCard(appointmentId: string): Promise<AppointmentCardData | null> {
  if (!z.uuid().safeParse(appointmentId).success) return null;
  const ctx = await activeContext();
  if (!ctx) return null;
  const { supabase } = ctx;
  const role = ctx.session.clinic?.role ?? null;
  const operatesFinance = role !== null && role !== "dentist";
  const { data: appt } = await supabase
    .from("appointments")
    .select("id, patient_id, created_by, created_at, confirmed_at, arrived_at, patients(birth_date, phone, whatsapp, referred_by_patient_id, referred_by_partner_id)")
    .eq("id", appointmentId)
    .maybeSingle();
  if (!appt?.patients) return null;
  const p = appt.patients;
  const today = utcToZoned(new Date()).date;

  const [alertsRes, returnRes, creatorRes, confirmRes, referrerRes, partnerRes, clinicalRes, finance] = await Promise.all([
    supabase.rpc("patient_alerts", { _patient_id: appt.patient_id }),
    supabase.from("patient_returns").select("id", { count: "exact", head: true }).eq("patient_id", appt.patient_id).eq("status", "pending").lt("due_date", today),
    appt.created_by ? supabase.from("profiles").select("full_name").eq("id", appt.created_by).maybeSingle() : Promise.resolve({ data: null }),
    // Confirmação pelo botão do WhatsApp fica no log (a recepção e a gestão leem).
    appt.confirmed_at
      ? supabase.from("messages_log").select("id", { count: "exact", head: true }).eq("appointment_id", appt.id).eq("status", "received")
      : Promise.resolve({ count: 0 }),
    p.referred_by_patient_id ? supabase.from("patients").select("full_name").eq("id", p.referred_by_patient_id).maybeSingle() : Promise.resolve({ data: null }),
    p.referred_by_partner_id ? supabase.from("referral_partners").select("name").eq("id", p.referred_by_partner_id).maybeSingle() : Promise.resolve({ data: null }),
    role === "owner" || role === "manager" ? supabase.rpc("appointment_has_clinical_record", { _appointment_id: appt.id }) : Promise.resolve({ data: true }),
    operatesFinance ? loadFinance(supabase, appt.patient_id, today) : Promise.resolve(null),
  ]);

  const referrer = (referrerRes.data as { full_name: string } | null)?.full_name ?? (partnerRes.data as { name: string } | null)?.name ?? null;
  return {
    patient: { birthDate: p.birth_date, phone: p.phone, whatsapp: p.whatsapp, referredBy: referrer ? referrer.split(" ")[0]! : null },
    alerts: (alertsRes.data ?? []) as AppointmentCardData["alerts"],
    returnOverdue: (returnRes.count ?? 0) > 0,
    createdByName: (creatorRes.data as { full_name: string | null } | null)?.full_name ?? null,
    createdAt: appt.created_at,
    confirmedAt: appt.confirmed_at,
    confirmedByWhatsApp: (confirmRes.count ?? 0) > 0,
    arrivedAt: appt.arrived_at,
    finance,
    canDelete: (role === "owner" || role === "manager") && clinicalRes.data === false,
  };
}

async function loadFinance(supabase: Supabase, patientId: string, today: string) {
  const [recRes, planRes, methodsRes, creditRes] = await Promise.all([
    supabase.from("receivables").select("id, description, amount_cents, due_date, status, plan_id").eq("patient_id", patientId),
    supabase
      .from("treatment_plans")
      .select("id")
      .eq("patient_id", patientId)
      .in("status", ["approved", "partially_approved", "completed"])
      .order("approved_at", { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle(),
    supabase.from("payment_methods").select("id, name, fee_percent").eq("active", true).order("name"),
    supabase.rpc("patient_credit_balance", { _patient_id: patientId }),
  ]);
  return { status: financialStatus(recRes.data ?? [], today, planRes.data?.id ?? null), paymentMethods: methodsRes.data ?? [], creditCents: creditRes.data ?? 0 };
}

/** Exclui a consulta (gestão; o banco recusa se houver evolução ligada). */
export async function deleteAppointment(appointmentId: string): Promise<Result> {
  if (!z.uuid().safeParse(appointmentId).success) return { error: "Consulta inválida." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("appointments").delete().eq("id", appointmentId).select("id");
  if (error) return { error: agendaError(error) };
  if (!data.length) return { error: "Só a gestão exclui, e só consulta sem evolução no prontuário. Use Desmarcar." };
  revalidatePath(AGENDA_PATH);
  return { id: appointmentId };
}

/** Marcadores direto do cartão: inclui ou tira um. */
export async function toggleAppointmentTag(appointmentId: string, tagId: string, on: boolean): Promise<Result> {
  if (!z.uuid().safeParse(appointmentId).success || !z.uuid().safeParse(tagId).success) return { error: "Inválido." };
  const ctx = await activeContext();
  if (!ctx) return { error: "Sessão expirada." };
  const { error } = on
    ? await ctx.supabase.from("appointment_tag_links").insert({ appointment_id: appointmentId, tag_id: tagId, clinic_id: ctx.clinicId })
    : await ctx.supabase.from("appointment_tag_links").delete().eq("appointment_id", appointmentId).eq("tag_id", tagId);
  if (error && error.code !== "23505") return { error: agendaError(error) };
  revalidatePath(AGENDA_PATH);
  return {};
}
