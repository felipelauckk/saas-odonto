import "server-only";

import { fetchAll } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { utcToZoned, zonedToUtc } from "@/lib/timezone";

import { bucketOf, horizon, type ReturnBucket } from "./logic";

export type ReturnRow = {
  id: string;
  patientId: string;
  patientName: string;
  hasPhone: boolean;
  reason: string;
  procedureName: string | null;
  returnMonths: number | null;
  priceCents: number;
  professionalName: string | null;
  dueDate: string;
  /** Dia (fuso da clínica) da consulta que gerou o retorno. */
  lastVisit: string | null;
  /** Dia (fuso da clínica) do último lembrete. */
  notifiedOn: string | null;
  bucket: ReturnBucket;
};

export type ReturnsScreen = {
  rows: ReturnRow[];
  /** Voltaram este mês: retornos que viraram consulta marcada ou feita desde o dia 1. */
  recovered: { count: number; amountCents: number };
  template: { id: string; body: string; active: boolean } | null;
  rules: { id: string; name: string; months: number }[];
};

/** Tudo da tela de retornos (RLS limita à clínica). */
export async function getReturnsScreen(today: string): Promise<ReturnsScreen> {
  const supabase = await createClient();
  const monthStart = `${today.slice(0, 7)}-01`;
  const [rows, recoveredRes, templateRes, rulesRes] = await Promise.all([
    fetchAll((a, b) =>
      supabase
        .from("patient_returns")
        .select(
          "id, patient_id, reason, due_date, notified_at, patients(full_name, whatsapp, phone), professionals(name), procedures(name, price_cents, return_months), source:appointments!patient_returns_source_appointment_id_clinic_id_fkey(starts_at)",
        )
        .eq("status", "pending")
        .lte("due_date", horizon(today))
        .order("due_date")
        .order("id")
        .range(a, b),
    ),
    supabase
      .from("patient_returns")
      .select("id, procedures(price_cents)")
      .in("status", ["scheduled", "done"])
      .gte("updated_at", zonedToUtc(monthStart, "00:00").toISOString()),
    supabase.from("message_templates").select("id, body, active").eq("kind", "return_reminder").maybeSingle(),
    supabase.from("procedures").select("id, name, return_months").eq("active", true).not("return_months", "is", null).order("return_months").order("name"),
  ]);

  const list: ReturnRow[] = [];
  for (const r of rows) {
    const bucket = bucketOf(r.due_date, today);
    if (!bucket) continue;
    list.push({
      id: r.id,
      patientId: r.patient_id,
      patientName: r.patients?.full_name ?? "Paciente",
      hasPhone: Boolean(r.patients?.whatsapp ?? r.patients?.phone),
      reason: r.reason,
      procedureName: r.procedures?.name ?? null,
      returnMonths: r.procedures?.return_months ?? null,
      priceCents: r.procedures?.price_cents ?? 0,
      professionalName: r.professionals?.name ?? null,
      dueDate: r.due_date,
      lastVisit: r.source?.starts_at ? utcToZoned(r.source.starts_at).date : null,
      notifiedOn: r.notified_at ? utcToZoned(r.notified_at).date : null,
      bucket,
    });
  }
  const recovered = recoveredRes.data ?? [];
  return {
    rows: list,
    recovered: { count: recovered.length, amountCents: recovered.reduce((s, r) => s + (r.procedures?.price_cents ?? 0), 0) },
    template: templateRes.data ?? null,
    rules: (rulesRes.data ?? []).map((p) => ({ id: p.id, name: p.name, months: p.return_months! })),
  };
}

