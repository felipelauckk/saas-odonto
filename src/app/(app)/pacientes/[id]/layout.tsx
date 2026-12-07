import { notFound } from "next/navigation";
import { z } from "zod";

import {
  getClinicalAccess,
  getPatientAlerts,
} from "@/features/clinical/queries";
import { patientPhotoUrl } from "@/features/patients/actions";
import { PatientHeader } from "@/features/patients/components/patient-header";
import { PatientSummary } from "@/features/patients/components/patient-summary";
import { PatientTabs } from "@/features/patients/components/patient-tabs";
import { AttendanceBar } from "@/features/patients/components/attendance-bar";
import { utcToZoned } from "@/lib/timezone";
import { getPatient, getPatientSummary } from "@/features/patients/queries";
import { requireClinic } from "@/features/tenancy/guards";
import { optional } from "@/lib/optional";
import { getSiteUrl } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";

/** Links públicos da clínica (agendamento online ativo e formulário de captação). */
async function publicLinks(clinicId: string, patientId: string) {
  const supabase = await createClient();
  const [site, { data: booking }, { data: clinic }] = await Promise.all([
    getSiteUrl(),
    supabase
      .from("online_booking_settings")
      .select("slug, enabled")
      .eq("clinic_id", clinicId)
      .maybeSingle(),
    supabase
      .from("clinics")
      .select("lead_form_token, google_review_url")
      .eq("id", clinicId)
      .maybeSingle(),
  ]);
  return {
    bookingUrl:
      booking?.enabled && booking.slug
        ? `${site}/agendar/${booking.slug}`
        : null,
    referralUrl: clinic?.lead_form_token
      ? `${site}/captacao/${clinic.lead_form_token}?origem=indicacao&indicado_por=${patientId}`
      : null,
    reviewUrl: clinic?.google_review_url ?? null,
  };
}

/** Consulta do paciente em atendimento agora (para a barra fixa da ficha). */
async function inProgress(patientId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("appointments")
    .select("id, starts_at, professionals(name)")
    .eq("patient_id", patientId)
    .eq("status", "in_progress")
    .order("starts_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

export default async function PatientLayout({
  children,
  params,
}: LayoutProps<"/pacientes/[id]">) {
  const session = await requireClinic();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  // Saldo e situação financeira só para quem opera o financeiro (o dentista vê só parte das cobranças).
  const operatesFinance = session.clinic.role !== "dentist";
  const [patient, alerts, access, summary, links, attending] =
    await Promise.all([
      getPatient(id),
      getPatientAlerts(id),
      getClinicalAccess(),
      optional("ficha", getPatientSummary(id, operatesFinance)),
      publicLinks(session.clinic.id, id),
      inProgress(id),
    ]);
  if (!patient) notFound();
  const photoUrl = await patientPhotoUrl(patient.photo_path);
  const balance = summary.ok ? summary.value.balance : null;

  return (
    <div className="space-y-5">
      {/* Cabeçalho, números e abas num painel branco único. */}
      <div className="space-y-5 rounded-card bg-card px-4 pt-5 shadow-card sm:px-6 sm:pt-6">
        <PatientHeader
          patient={patient}
          canExport={access.canRead}
          canPortal={operatesFinance}
          photoUrl={photoUrl}
          finance={balance ? { overdueCents: balance.overdueCents } : null}
          bookingUrl={links.bookingUrl}
          referralUrl={operatesFinance ? links.referralUrl : null}
          reviewUrl={links.reviewUrl}
        />
        <PatientSummary alerts={alerts} summary={summary} />
        <PatientTabs patientId={patient.id} />
      </div>
      {children}
      {attending ? (
        <AttendanceBar
          appointmentId={attending.id}
          patientId={patient.id}
          since={utcToZoned(attending.starts_at).time}
          professional={attending.professionals?.name ?? null}
        />
      ) : null}
    </div>
  );
}
