import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, CircleCheck, CircleX, Sofa } from "lucide-react";
import { cn } from "cn";

import { KpiStrip } from "@/components/app/kpi-strip";
import { SubpageHeader } from "@/components/layout/subpage-header";
import { AppointmentStatusBadge } from "@/features/agenda/components/status-badge";
import { WaitingRoom } from "@/features/agenda/components/waiting-room";
import { getWaitingRoom } from "@/features/agenda/queries";
import { getTodayAppointments } from "@/features/dashboard/queries";
import { requireClinic } from "@/features/tenancy/guards";
import { todayIso } from "@/lib/dates";
import { utcToZoned } from "@/lib/timezone";

export const metadata: Metadata = { title: "Sala de espera" };

const TABS = [
  { key: "clinica", label: "Na clínica" },
  { key: "chegar", label: "Ainda vão chegar" },
  { key: "atendidos", label: "Atendidos" },
  { key: "faltas", label: "Faltas" },
] as const;
type Tab = (typeof TABS)[number]["key"];

/** Fila do dia: quem está na clínica, quem ainda vem, os atendidos e as faltas. */
export default async function Page({ searchParams }: PageProps<"/agenda/sala-de-espera">) {
  const session = await requireClinic();
  const unit = session.activeUnit;
  if (!unit) return null;
  const { aba } = await searchParams;
  const tab: Tab = TABS.some((t) => t.key === aba) ? (aba as Tab) : "clinica";
  const today = todayIso();
  const [rows, todayList] = await Promise.all([getWaitingRoom(unit.id, today), getTodayAppointments(unit.id)]);

  const inProgress = todayList.filter((a) => a.status === "in_progress");
  const groups: Record<Tab, typeof todayList> = {
    clinica: inProgress,
    chegar: todayList.filter((a) => a.status === "scheduled" || a.status === "confirmed"),
    atendidos: todayList.filter((a) => a.status === "done"),
    faltas: todayList.filter((a) => a.status === "no_show"),
  };
  const counts: Record<Tab, number> = { clinica: rows.length + inProgress.length, chegar: groups.chegar.length, atendidos: groups.atendidos.length, faltas: groups.faltas.length };

  return (
    <div className="space-y-5">
      <SubpageHeader title="Sala de espera" description={`Fila do dia · ${unit.name}. Atualiza sozinha.`} backHref="/agenda" backLabel="Agenda" />

      <KpiStrip
        label="Hoje"
        items={[
          { label: "Na clínica", value: String(counts.clinica), icon: Sofa, tint: "sky", context: `${inProgress.length} em atendimento` },
          { label: "Ainda vão chegar", value: String(counts.chegar), icon: CalendarClock, tint: "lilac", context: groups.chegar[0] ? `próxima às ${utcToZoned(groups.chegar[0].starts_at).time}` : "ninguém até o fim do dia" },
          { label: "Atendidos", value: String(counts.atendidos), icon: CircleCheck, tint: "mint", context: `de ${todayList.filter((a) => a.status !== "no_show").length} consultas hoje` },
          { label: "Faltas", value: String(counts.faltas), icon: CircleX, tint: "rose", context: counts.faltas ? "confira o motivo na agenda" : "nenhuma falta hoje" },
        ]}
      />

      <section className="space-y-4 rounded-card bg-card p-4 shadow-card sm:p-6" aria-label="Fila do dia">
        <nav aria-label="Situação" className="flex flex-wrap gap-1.5">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={t.key === "clinica" ? "/agenda/sala-de-espera" : `/agenda/sala-de-espera?aba=${t.key}`}
              aria-current={tab === t.key ? "page" : undefined}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[0.8125rem] font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/40 pointer-coarse:h-11",
                tab === t.key ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {t.label}
              <span className={cn("tabular-nums", tab === t.key ? "opacity-70" : "text-subtle-foreground")}>{counts[t.key]}</span>
            </Link>
          ))}
        </nav>

        {tab === "clinica" ? <WaitingRoom rows={rows} unitId={unit.id} /> : null}
        {groups[tab].length ? (
          <ul className="flex flex-col gap-2">
            {groups[tab].map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-muted px-4 py-3">
                <span className="w-12 shrink-0 text-sm font-bold tabular-nums">{utcToZoned(a.starts_at).time}</span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-bold">{a.patients?.full_name}</span>
                    <AppointmentStatusBadge status={a.status} />
                  </span>
                  <span className="truncate text-xs text-subtle-foreground">{[a.type, a.professionals?.name].filter(Boolean).join(" · ")}</span>
                </span>
                <Link
                  href={`/pacientes/${a.patient_id}`}
                  className="inline-flex h-9 items-center rounded-full border border-input bg-card px-3.5 text-[0.8125rem] font-bold outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/40"
                >
                  Ficha
                </Link>
              </li>
            ))}
          </ul>
        ) : tab !== "clinica" ? (
          <p className="rounded-2xl bg-muted px-6 py-10 text-center text-sm text-muted-foreground">Ninguém nesta lista agora.</p>
        ) : null}
      </section>
    </div>
  );
}
