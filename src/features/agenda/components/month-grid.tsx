"use client";

import { cn } from "cn";

import { professionalColor } from "@/lib/professional-colors";
import { addDays, timeToMinutes, weekdayOf } from "@/lib/timezone";

import { FREEING_STATUSES } from "../labels";
import { monthGridStart, occupancy } from "../overview";
import type { AgendaData } from "../queries";

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/**
 * Visão do mês: a clínica inteira. Cada dia mostra o total de consultas, uma
 * barrinha de ocupação por dentista (na cor dele) e uma etiqueta: faltas nos dias
 * que passaram, "a confirmar" nos próximos. Clicar abre o dia.
 */
export function MonthGrid({ data, date, today, onPick }: { data: AgendaData; date: string; today: string; onPick: (day: string) => void }) {
  const month = date.slice(0, 7);
  const start = monthGridStart(date);
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const working = (professionalId: string, day: string) =>
    data.schedules
      .filter((s) => s.professional_id === professionalId && s.weekday === weekdayOf(day))
      .map((s) => ({ startMin: timeToMinutes(s.start_time), endMin: timeToMinutes(s.end_time) }));

  return (
    <div className="overflow-hidden rounded-card bg-card p-3 shadow-card sm:p-4">
      <div className="grid grid-cols-7 gap-1.5 pb-1.5" aria-hidden>
        {WEEKDAYS.map((w) => (
          <span key={w} className="text-center type-label text-subtle-foreground">
            {w}
          </span>
        ))}
      </div>
      <ol className="grid grid-cols-7 gap-1.5" aria-label="Dias do mês">
        {days.map((day) => {
          const inMonth = day.slice(0, 7) === month;
          const appts = data.appointments.filter((a) => a.date === day);
          const active = appts.filter((a) => !FREEING_STATUSES.includes(a.status));
          const past = day < today;
          const isToday = day === today;
          const noShows = appts.filter((a) => a.status === "no_show").length;
          const toConfirm = appts.filter((a) => a.status === "scheduled").length;
          const pros = data.professionals
            .map((p) => ({ p, ratio: occupancy(appts.filter((a) => a.professionalId === p.id), working(p.id, day)) }))
            .filter((x) => x.ratio !== null);
          const closed = pros.length === 0;
          const tag = past ? (noShows ? `${noShows} ${noShows === 1 ? "falta" : "faltas"}` : null) : toConfirm ? `${toConfirm} a confirmar` : null;
          const label = `${Number(day.slice(8))}, ${active.length} ${active.length === 1 ? "consulta" : "consultas"}${closed ? ", fechado" : ""}${tag ? `, ${tag}` : ""}`;
          return (
            <li key={day} className="min-w-0">
              <button
                type="button"
                onClick={() => onPick(day)}
                aria-label={label}
                aria-current={isToday ? "date" : undefined}
                className={cn(
                  "flex h-full min-h-20 w-full flex-col gap-1 rounded-2xl border p-1.5 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40 sm:min-h-26 sm:p-2.5",
                  isToday ? "border-primary bg-accent" : past ? "border-transparent bg-muted" : "border-border-soft bg-card hover:bg-muted",
                  closed && !isToday && "bg-[repeating-linear-gradient(135deg,transparent,transparent_6px,var(--color-muted)_6px,var(--color-muted)_12px)]",
                  !inMonth && "opacity-45",
                )}
              >
                <span className="flex items-baseline justify-between gap-1">
                  <span className={cn("text-sm font-bold tabular-nums", isToday && "text-primary")}>{Number(day.slice(8))}</span>
                  {active.length ? <span className="hidden text-[0.6875rem] font-semibold text-subtle-foreground tabular-nums sm:inline">{active.length}</span> : null}
                </span>
                {closed ? (
                  <span className="text-[0.6875rem] font-semibold text-subtle-foreground">Fechado</span>
                ) : (
                  <span className="flex flex-col gap-0.5" aria-hidden>
                    {pros.map(({ p, ratio }) => (
                      <span key={p.id} className="block h-1 w-full overflow-hidden rounded-full bg-track">
                        <span className="block h-full rounded-full" style={{ width: `${Math.round((ratio ?? 0) * 100)}%`, backgroundColor: professionalColor(p.color).value }} />
                      </span>
                    ))}
                  </span>
                )}
                {tag ? (
                  <span
                    className={cn(
                      "mt-auto hidden w-fit rounded-full px-1.5 text-[0.6875rem] font-bold sm:inline-block",
                      past ? "bg-destructive-soft text-destructive" : "bg-warning-soft text-warning",
                    )}
                  >
                    {tag}
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
