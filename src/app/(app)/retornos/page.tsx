import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, CalendarDays, RotateCcw, Settings2, TriangleAlert } from "lucide-react";

import { StatTiles } from "@/components/app/stat-tiles";
import { buttonVariants } from "@/components/ui/button";
import { ReminderPanel } from "@/features/returns/components/reminder-panel";
import { ReturnsBoard } from "@/features/returns/components/returns-board";
import { daysBetween, spanLabel } from "@/features/returns/logic";
import { getReturnsScreen } from "@/features/returns/queries";
import { requireClinic } from "@/features/tenancy/guards";
import { canManageClinic } from "@/features/tenancy/roles";
import { todayIso } from "@/lib/dates";
import { formatCurrency } from "@/lib/format";
import { firstName } from "@/lib/messaging/render";

export const metadata: Metadata = { title: "Retornos" };

export default async function Page() {
  const session = await requireClinic();
  const today = todayIso();
  const { rows, recovered, template, rules } = await getReturnsScreen(today);
  const canManage = canManageClinic(session.clinic.role);

  const overdue = rows.filter((r) => r.bucket === "overdue");
  const month = rows.filter((r) => r.bucket === "month");
  const next = rows.filter((r) => r.bucket === "next");
  const stalledCents = overdue.reduce((s, r) => s + r.priceCents, 0);
  const remindedThisMonth = month.filter((r) => r.notifiedOn).length;

  // Exemplo da prévia: o primeiro paciente da lista (ou um genérico).
  const first = overdue[0] ?? month[0] ?? next[0];
  const sample = {
    paciente: first ? firstName(first.patientName) : "Maria",
    clinica: session.clinic.name,
    procedimento: (first?.procedureName ?? "limpeza").toLowerCase(),
    profissional: first?.professionalName ?? "Dra. Ana",
    tempo: first?.lastVisit ? spanLabel(daysBetween(first.lastVisit, today)) : "6 meses",
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="type-display">Retornos</h1>
          <p className="text-sm text-muted-foreground">
            Pacientes que precisam voltar
            {stalledCents > 0 ? (
              <>
                {" · "}
                <strong className="font-bold text-warning">{formatCurrency(stalledCents)} em consultas paradas</strong>
              </>
            ) : null}
          </p>
        </div>
        {canManage ? (
          <Link href="/configuracoes/procedimentos" className={buttonVariants({ variant: "outline" })}>
            <Settings2 aria-hidden />
            Regras de retorno
          </Link>
        ) : null}
      </header>

      <StatTiles
        label="Resumo dos retornos"
        items={[
          { label: "Vencidos", value: overdue.length, context: stalledCents > 0 ? `${formatCurrency(stalledCents)} parados` : "ninguém com valor parado", icon: TriangleAlert, tone: "peach" },
          { label: "Vencem este mês", value: month.length, context: `${remindedThisMonth} já ${remindedThisMonth === 1 ? "lembrado" : "lembrados"}`, icon: CalendarDays, tone: "sky" },
          { label: "Próximos 30 dias", value: next.length, context: template?.active ? "lembrete sai sozinho" : "lembrete automático desligado", icon: CalendarClock, tone: "lilac" },
          { label: "Voltaram este mês", value: recovered.count, context: recovered.amountCents > 0 ? `${formatCurrency(recovered.amountCents)} recuperados` : "marcaram nova consulta", icon: RotateCcw, tone: "mint", accent: true },
        ]}
      />

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <ReturnsBoard rows={rows} today={today} canSend={session.clinic.role !== "dentist"} />
        <ReminderPanel template={template} canEdit={canManage} rules={rules} sample={sample} />
      </div>
    </div>
  );
}
