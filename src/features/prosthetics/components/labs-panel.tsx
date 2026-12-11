import { MessageCircle } from "lucide-react";
import { cn } from "cn";

import { formatCurrency } from "@/lib/format";
import { toWhatsAppNumber } from "@/lib/messaging/render";

import type { LabStats } from "../logic";

type Month = { label: string; costCents: number; chargedCents: number };

function labSub(l: LabStats) {
  const jobs = l.atLab === 1 ? "1 trabalho lá" : `${l.atLab} trabalhos lá`;
  return l.avgDays === null ? jobs : `${jobs} · prazo médio de ${l.avgDays} ${l.avgDays === 1 ? "dia" : "dias"}`;
}

/** Lateral da tela de próteses: como cada laboratório está entregando e o resultado do mês. */
export function LabsPanel({ labs, month }: { labs: LabStats[]; month: Month }) {
  const margin = month.chargedCents > 0 ? Math.round(((month.chargedCents - month.costCents) / month.chargedCents) * 100) : null;
  return (
    <aside className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-1">
      <section aria-labelledby="labs-title" className="rounded-card bg-card p-5 shadow-card">
        <h2 id="labs-title" className="type-title">Laboratórios</h2>
        {labs.length ? (
          <ul className="mt-3 divide-y divide-border-soft">
            {labs.map((l) => {
              const wa = toWhatsAppNumber(l.phone);
              const good = l.onTimePct === null || l.onTimePct >= 85;
              return (
                <li key={l.labId} className="space-y-2 py-3 first:pt-1 last:pb-0">
                  <div className="flex items-start gap-2">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-sm font-bold">{l.name}</span>
                      <span className="text-xs text-muted-foreground">{labSub(l)}</span>
                    </span>
                    {wa ? (
                      <a
                        href={`https://wa.me/${wa}`}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`WhatsApp do ${l.name}`}
                        className="flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground pointer-coarse:size-11"
                      >
                        <MessageCircle className="size-4" aria-hidden />
                      </a>
                    ) : null}
                  </div>
                  {l.onTimePct !== null ? (
                    <div className="flex items-center gap-2.5">
                      <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-track">
                        <span className={cn("block h-full rounded-full", good ? "bg-primary" : "bg-destructive-strong")} style={{ width: `${l.onTimePct}%` }} />
                      </span>
                      <span className={cn("text-xs font-extrabold whitespace-nowrap tabular-nums", good ? "text-success" : "text-destructive")}>{l.onTimePct}% no prazo</span>
                    </div>
                  ) : (
                    <p className="text-xs text-subtle-foreground">Ainda sem entregas para medir o prazo</p>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">Os laboratórios aparecem aqui quando um trabalho é enviado para eles.</p>
        )}
      </section>

      <section aria-labelledby="month-title" className="rounded-card bg-card p-5 shadow-card">
        <h2 id="month-title" className="type-title capitalize">{month.label}</h2>
        <dl className="mt-3 space-y-2.5 text-sm">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-muted-foreground">Custo de laboratório</dt>
            <dd className="font-bold tabular-nums">{formatCurrency(month.costCents)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-muted-foreground">Cobrado dos pacientes</dt>
            <dd className="font-bold tabular-nums">{formatCurrency(month.chargedCents)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-muted-foreground">Margem das próteses</dt>
            <dd className={cn("font-bold tabular-nums", margin !== null && margin >= 0 ? "text-success" : margin !== null ? "text-destructive" : "text-muted-foreground")}>
              {margin === null ? "—" : `${margin}%`}
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-subtle-foreground">Trabalhos entregues no mês. O valor cobrado vem do item do orçamento ligado ao pedido.</p>
      </section>
    </aside>
  );
}
