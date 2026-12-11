import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, CalendarDays, FileCheck2, HandCoins, Plus, Sofa, Wallet } from "lucide-react";
import { cn } from "cn";

import { KpiStrip, type Kpi } from "@/components/app/kpi-strip";
import { buttonVariants } from "@/components/ui/button";
import { getFunnel } from "@/features/analytics/queries";
import { BlockError, DashboardCard } from "@/features/dashboard/components/dashboard-card";
import { DaySummaryBanner } from "@/features/dashboard/components/day-summary";
import { FunnelBars } from "@/features/dashboard/components/funnel-card";
import { RecoveryList } from "@/features/dashboard/components/recovery-list";
import { RevenueChart } from "@/features/dashboard/components/revenue-chart";
import { TodayTimeline } from "@/features/dashboard/components/today-timeline";
import { WaitingNow } from "@/features/dashboard/components/waiting-now";
import { daySummary, greeting, relativeChange, revenuePace } from "@/features/dashboard/logic";
import {
  getAppointmentTrend,
  getDashboardMetrics,
  getQuoteConversion,
  getRecoveryQueues,
  getRevenueGoal,
  getRevenueSeries,
  getTodayAppointments,
} from "@/features/dashboard/queries";
import { requireClinic } from "@/features/tenancy/guards";
import { canManageClinic } from "@/features/tenancy/roles";
import { todayIso } from "@/lib/dates";
import { formatCurrency, formatCurrencyWhole } from "@/lib/format";
import { addDays, formatLongDate, utcToZoned } from "@/lib/timezone";
import { optional, type Optional } from "@/lib/optional";

export const metadata: Metadata = { title: "Painel" };

const percent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 0 });
const signedPercent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 0, signDisplay: "exceptZero" });
const monthLong = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" });

/** Bloco opcional: se falhar, só ele mostra o erro (o resto do painel segue). Nulo = bloco não se aplica. */
function block<T>(promise: Promise<T> | null): Promise<Optional<T> | null> {
  return promise ? optional("painel", promise) : Promise.resolve(null);
}

function monthName(month: string) {
  return monthLong.format(new Date(`${month}-01T00:00:00Z`));
}

export default async function Page({ searchParams }: PageProps<"/painel">) {
  const session = await requireClinic();
  const { escopo } = await searchParams;
  const role = session.clinic.role;
  const manager = canManageClinic(role);
  const isDentist = role === "dentist";
  const multiUnit = session.units.length > 1;
  // Gestão vê o consolidado por padrão quando há mais de uma unidade.
  const consolidated = multiUnit && manager && escopo !== "unidade";
  const unitId = multiUnit && !consolidated ? (session.activeUnit?.id ?? null) : null;

  const today = todayIso();
  const month = today.slice(0, 7);
  const prevMonth = addDays(`${month}-01`, -1).slice(0, 7);
  const now = utcToZoned(new Date());

  const [metrics, todayList, trend, revenue, conversion, goal, funnel, recovery] = await Promise.all([
    getDashboardMetrics(unitId),
    getTodayAppointments(unitId),
    block(getAppointmentTrend(unitId, today)),
    block(getRevenueSeries(unitId, today)),
    block(getQuoteConversion(unitId, today)),
    // Metas: só a gestão lê. Funil e CRC: só recepção e gestão (como no menu).
    block(manager ? getRevenueGoal(unitId, today) : null),
    block(isDentist ? null : getFunnel(`${month}-01`, today)),
    block(isDentist ? null : getRecoveryQueues(today)),
  ]);

  const goalValue = goal?.ok ? goal.value : null;
  const pace = revenue?.ok ? revenuePace(revenue.value.daily, today, goalValue) : null;
  const noShowRate = metrics.past_appointments_30d ? metrics.no_show_30d / metrics.past_appointments_30d : 0;
  const stalledQuotes = recovery?.ok ? recovery.value.stalledQuotes : null;
  const unconfirmedTomorrow = trend?.ok ? trend.value.unconfirmedTomorrow : 0;

  const summary = daySummary({
    paceDelta: pace?.paceDelta ?? null,
    unconfirmedTomorrow,
    stalledQuotes,
    noShowRate,
    pastAppointments: metrics.past_appointments_30d,
  });
  const summaryActions = [
    unconfirmedTomorrow > 0 ? { href: `/agenda?data=${addDays(today, 1)}`, label: "Confirmar amanhã" } : null,
    stalledQuotes ? { href: "/orcamentos", label: "Abrir orçamentos parados", primary: true } : null,
  ].filter((a) => a !== null);

  const revenueChange = revenue?.ok && pace ? relativeChange(pace.total, revenue.value.previous) : null;
  const conversionDelta = conversion?.ok && conversion.value.rate !== null && conversion.value.previousRate !== null ? conversion.value.rate - conversion.value.previousRate : null;
  const overdue = metrics.receivable_overdue_cents;
  const noShowToday = trend?.ok ? trend.value.noShowToday : 0;

  // Hoje na clínica: quem está aqui, quem ainda vem e quantos já foram atendidos.
  const inClinic = todayList.filter((a) => a.status === "arrived" || a.status === "in_progress");
  const toCome = todayList.filter((a) => (a.status === "scheduled" || a.status === "confirmed") && utcToZoned(a.starts_at).minutes >= now.minutes);
  const nextToCome = toCome[0];
  const dayKpis: Kpi[] = [
    {
      label: "Na clínica agora",
      value: String(inClinic.length),
      href: "/agenda/sala-de-espera",
      icon: Sofa,
      tint: "sky",
      context: inClinic.length ? `${inClinic.filter((a) => a.status === "in_progress").length} em atendimento` : "ninguém esperando",
    },
    {
      label: "Ainda vão chegar",
      value: String(toCome.length),
      href: "/agenda",
      icon: CalendarClock,
      tint: "lilac",
      context: nextToCome ? `próxima às ${utcToZoned(nextToCome.starts_at).time} · ${nextToCome.patients?.full_name.split(" ")[0] ?? ""}` : "nenhuma até o fim do dia",
    },
  ];

  // O recebido no mês é o destaque (degradê); os demais vêm em cartões brancos.
  const kpis: Kpi[] = [
    {
      label: isDentist ? "Recebido no mês (seus)" : "Recebido no mês",
      value: formatCurrencyWhole(metrics.revenue_month_cents),
      href: "/financeiro?status=pagos",
      icon: Wallet,
      highlight: true,
      delta: revenueChange !== null ? { text: signedPercent.format(revenueChange), tone: revenueChange >= 0 ? "up" : "down" } : null,
      context: revenueChange !== null ? `vs. mesmo período de ${monthName(prevMonth)}` : "pagamentos recebidos",
      trend: pace && pace.accumulated.length > 1 ? pace.accumulated : undefined,
    },
    {
      label: "Consultas hoje",
      value: String(metrics.appointments_today),
      href: "/agenda",
      icon: CalendarDays,
      tint: "sky",
      context: [`${metrics.appointments_today_done} atendidas ou em atendimento`, noShowToday ? `${noShowToday} ${noShowToday === 1 ? "falta" : "faltas"}` : null].filter(Boolean).join(" · "),
      trend: trend?.ok ? trend.value.perDay : undefined,
    },
    {
      label: "A receber",
      value: formatCurrencyWhole(metrics.receivable_open_cents + overdue),
      href: "/financeiro",
      icon: HandCoins,
      tint: "peach",
      delta: overdue ? { text: `${formatCurrencyWhole(overdue)} vencido`, tone: "down" } : null,
      context: overdue ? "em aberto e vencido" : "nada vencido",
    },
    {
      label: "Conversão de orçamentos",
      value: conversion?.ok && conversion.value.rate !== null ? percent.format(conversion.value.rate) : "—",
      href: "/orcamentos",
      icon: FileCheck2,
      tint: "lilac",
      delta:
        conversionDelta !== null
          ? { text: `${conversionDelta > 0 ? "+" : ""}${Math.round(conversionDelta * 100)} p.p.`, tone: conversionDelta > 0 ? "up" : conversionDelta < 0 ? "down" : "flat" }
          : null,
      context: conversion?.ok
        ? conversion.value.issued
          ? `${conversion.value.approved} de ${conversion.value.issued} aprovados em ${monthName(month)}`
          : `nenhum orçamento apresentado em ${monthName(month)}`
        : "não foi possível calcular",
    },
  ];

  const firstName = session.user.fullName?.split(" ")[0];
  const dateLine = `${formatLongDate(today).replace(/^./, (c) => c.toUpperCase())} · ${now.time}${multiUnit ? ` · ${consolidated ? "todas as unidades" : session.activeUnit?.name}` : ""}`;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-2">
          <p className="text-[0.8125rem] text-muted-foreground">{dateLine}</p>
          <h1 className="type-display">{firstName ? `${greeting(Math.floor(now.minutes / 60))}, ${firstName}` : "Painel"}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {multiUnit && manager ? (
            <nav className="inline-flex rounded-lg bg-muted p-1" aria-label="Escopo dos indicadores">
              {[
                { href: "/painel", label: "Consolidado", active: consolidated },
                { href: "/painel?escopo=unidade", label: "Unidade atual", active: !consolidated },
              ].map((t) => (
                <Link
                  key={t.href}
                  href={t.href}
                  aria-current={t.active ? "page" : undefined}
                  className={cn(
                    "inline-flex h-8 items-center rounded-md px-3 text-sm font-medium pointer-coarse:h-11",
                    t.active ? "bg-background shadow-segment" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t.label}
                </Link>
              ))}
            </nav>
          ) : null}
          <Link href="/pacientes/novo" className={buttonVariants({ variant: "outline" })}>
            Novo paciente
          </Link>
          <Link href="/agenda" className={buttonVariants()}>
            <Plus aria-hidden />
            Nova consulta
          </Link>
        </div>
      </header>

      <DaySummaryBanner summary={summary} actions={summaryActions} />

      {/* Hoje: na clínica, ainda vão chegar, consultas e o recebido (destaque). */}
      <KpiStrip label="Hoje" items={[...dayKpis, kpis[1]!, kpis[0]!]} />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <DashboardCard id="sala" title="Sala de espera" description="Quem já chegou e quem está em atendimento" link={{ href: "/agenda/sala-de-espera", label: "Abrir sala de espera" }}>
            <WaitingNow appointments={inClinic} />
          </DashboardCard>
          <DashboardCard
          id="faturamento"
          title={`Faturamento de ${monthName(month)}`}
          description={
            goalValue
              ? `Recebido acumulado contra o ritmo necessário para a meta de ${formatCurrency(goalValue)}`
              : isDentist
                ? "Seus pagamentos recebidos, acumulados no mês"
                : "Recebido acumulado no mês e projeção até o fim"
          }
        >
          {pace ? <RevenueChart pace={pace} month={month} canSetGoal={manager && goal?.ok === true} /> : <BlockError what="o faturamento" />}
          </DashboardCard>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <DashboardCard id="hoje" title="Hoje na clínica" link={{ href: "/agenda", label: "Abrir agenda" }}>
            <TodayTimeline appointments={todayList} nowTime={now.time} nowMinutes={now.minutes} />
          </DashboardCard>
          <KpiStrip label="Do mês" items={kpis.slice(2)} className="sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-1" />
        </div>
      </div>

      {funnel || recovery ? (
        <div className="grid gap-5 lg:grid-cols-2">
          {funnel ? (
            <DashboardCard id="funil" title="Do primeiro contato ao tratamento fechado" description={`Leads de ${monthName(month)}, todas as origens`} link={{ href: "/crm", label: "Abrir CRM" }}>
              {funnel.ok ? <FunnelBars steps={funnel.value} /> : <BlockError what="o funil" />}
            </DashboardCard>
          ) : null}
          {recovery ? (
            <DashboardCard id="recuperar" title="Para recuperar" link={{ href: "/retornos", label: "Abrir retornos" }}>
              {recovery.ok ? <RecoveryList queues={recovery.value.queues} /> : <BlockError what="as filas de recuperação" />}
            </DashboardCard>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
