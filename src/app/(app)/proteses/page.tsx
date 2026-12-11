import type { Metadata } from "next";
import { CircleCheck, FlaskConical, PackageCheck, TriangleAlert } from "lucide-react";

import { StatTiles } from "@/components/app/stat-tiles";
import { LabsPanel } from "@/features/prosthetics/components/labs-panel";
import { ProstheticsWorkspace } from "@/features/prosthetics/components/prosthetics-list";
import { averageTurnaround, isLabLate, labStats } from "@/features/prosthetics/logic";
import { getProstheticsBoard } from "@/features/prosthetics/queries";
import { canManageClinic } from "@/features/tenancy/roles";
import { requireClinic } from "@/features/tenancy/guards";
import { todayIso } from "@/lib/dates";
import { formatCurrency } from "@/lib/format";

export const metadata: Metadata = { title: "Próteses" };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default async function Page() {
  const session = await requireClinic();
  const today = todayIso();
  const { orders, labs, services, professionals } = await getProstheticsBoard(today);

  const atLab = orders.filter((o) => o.stage === "sent");
  const late = orders.filter((o) => isLabLate(o, today));
  const tryIn = orders.filter((o) => o.stage === "try_in").length;
  const ready = orders.filter((o) => o.stage === "ready").length;
  const avgDays = averageTurnaround(orders);
  const perLab = labStats(orders, today);
  const worstLab = [...perLab].sort((a, b) => b.late - a.late)[0];

  const monthStart = `${today.slice(0, 7)}-01`;
  const deliveredMonth = orders.filter((o) => o.stage === "delivered" && o.stageChangedOn >= monthStart);
  const month = {
    label: new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" }).format(new Date(`${monthStart}T12:00:00Z`)),
    costCents: deliveredMonth.reduce((s, o) => s + o.costCents, 0),
    chargedCents: deliveredMonth.reduce((s, o) => s + o.planItemPriceCents, 0),
  };

  const heading = (
    <div className="space-y-1">
      <h1 className="type-display">Próteses</h1>
      <p className="text-sm text-muted-foreground">
        {plural(atLab.length, "trabalho no laboratório", "trabalhos no laboratório")}
        {late.length ? (
          <>
            {" · "}
            <strong className="font-bold text-destructive">{plural(late.length, "atrasado", "atrasados")}</strong>
          </>
        ) : null}
        {` · ${plural(tryIn, "pronto para prova", "prontos para prova")}`}
      </p>
    </div>
  );

  const stats = (
    <StatTiles
      label="Resumo das próteses"
      items={[
        { label: "No laboratório", value: atLab.length, context: avgDays === null ? "prazo médio ainda sem dados" : `prazo médio de ${plural(avgDays, "dia", "dias")}`, icon: FlaskConical, tone: "sky" },
        { label: "Atrasados", value: late.length, context: late.length && worstLab?.late ? `mais em ${worstLab.name}` : "tudo no prazo", icon: TriangleAlert, tone: "rose" },
        { label: "Prontos para prova", value: tryIn, context: ready ? plural(ready, "pronto para entrega", "prontos para entrega") : "nenhum para entregar", icon: CircleCheck, tone: "mint", accent: true },
        { label: "Entregues no mês", value: deliveredMonth.length, context: month.chargedCents ? `${formatCurrency(month.chargedCents)} em tratamentos` : "entregas do mês", icon: PackageCheck, tone: "lilac" },
      ]}
    />
  );

  return (
    <ProstheticsWorkspace
      orders={orders}
      options={{ labs, services, professionals }}
      today={today}
      canManage={canManageClinic(session.clinic.role)}
      heading={heading}
      stats={stats}
      aside={<LabsPanel labs={perLab} month={month} />}
    />
  );
}
