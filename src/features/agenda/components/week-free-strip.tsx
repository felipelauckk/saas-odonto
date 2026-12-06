"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";

import { addDays, startOfWeek, weekdayOf } from "@/lib/timezone";

import { loadWeekFree, type WeekFreeResult } from "../actions";
import { freeLabel, type DayFree } from "../free-slots";

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const monthYear = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });

type Props = {
  professionalId: string;
  professionalName: string;
  /** Data escolhida (AAAA-MM-DD). */
  date: string;
  /** Consulta sendo editada (o horário dela conta como livre). */
  excludeId: string | null;
  onPick: (date: string) => void;
};

function dayText(d: DayFree) {
  if (d.state === "off") return "sem expediente";
  if (d.state === "past") return "já passou";
  return freeLabel(d.freeMin);
}

/** Dias da semana da data, cada um com o tempo livre do dentista. Setas trocam de semana. */
export function WeekFreeStrip({ professionalId, professionalName, date, excludeId, onPick }: Props) {
  // Semana mostrada: segue a data escolhida, mas as setas andam sem trocar a data.
  const [shown, setShown] = useState({ forDate: date, monday: startOfWeek(date) });
  const monday = shown.forDate === date ? shown.monday : startOfWeek(date);
  const queryKey = `${professionalId}|${monday}|${excludeId}`;
  const [loaded, setLoaded] = useState<{ key: string; result: WeekFreeResult } | null>(null);

  useEffect(() => {
    if (!professionalId) return;
    let alive = true;
    loadWeekFree({ professionalId, date: monday, excludeId }).then((result) => {
      if (alive) setLoaded({ key: queryKey, result });
    });
    return () => {
      alive = false;
    };
  }, [professionalId, monday, excludeId, queryKey]);

  const result = loaded?.key === queryKey ? loaded.result : null;
  const move = (weeks: number) => setShown({ forDate: date, monday: addDays(monday, weeks * 7) });
  const month = monthYear.format(new Date(`${monday}T12:00:00Z`));

  return (
    <div className="space-y-2" aria-busy={!result}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium" id="week-free-label">
          Tempo livre de {professionalName}
        </span>
        <div className="flex items-center gap-1">
          <span className="mr-1 text-[0.8125rem] text-muted-foreground first-letter:uppercase">{month}</span>
          <button
            type="button"
            onClick={() => move(-1)}
            aria-label="Semana anterior"
            className="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted pointer-coarse:size-11"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => move(1)}
            aria-label="Próxima semana"
            className="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted pointer-coarse:size-11"
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      {result?.error ? (
        <p className="text-sm text-destructive">{result.error}</p>
      ) : (
        <div role="group" aria-labelledby="week-free-label" className={cn("grid gap-1.5", result?.days.length === 7 ? "grid-cols-7" : "grid-cols-6")}>
          {(result?.days ?? [0, 1, 2, 3, 4, 5].map((i) => ({ date: addDays(monday, i), state: "loading" as const, freeMin: 0 }))).map((d) => {
            const selected = d.date === date;
            const text = d.state === "loading" ? "…" : dayText(d);
            const full = d.state === "open" && d.freeMin === 0;
            const muted = d.state === "off" || d.state === "past";
            return (
              <button
                key={d.date}
                type="button"
                aria-pressed={selected}
                aria-label={`${WEEKDAYS[weekdayOf(d.date)]} ${Number(d.date.slice(8))}, ${text}`}
                disabled={d.state === "off" || d.state === "loading"}
                onClick={() => onPick(d.date)}
                className={cn(
                  "flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-2 text-center transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
                  selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : full
                      ? "border-dashed border-input bg-transparent hover:bg-muted"
                      : muted
                        ? "border-transparent bg-muted text-muted-foreground"
                        : "border-input bg-card hover:bg-muted",
                  d.state === "off" && "cursor-not-allowed opacity-60",
                )}
              >
                <span className={cn("text-[0.6875rem] font-semibold uppercase", !selected && "text-muted-foreground")}>{WEEKDAYS[weekdayOf(d.date)]}</span>
                <span className="text-base font-semibold tabular-nums">{Number(d.date.slice(8))}</span>
                <span className={cn("text-[0.6875rem] leading-tight font-semibold", !selected && (d.state === "open" && d.freeMin > 0 ? "text-primary" : "text-muted-foreground"))}>
                  {text}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
