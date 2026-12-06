"use client";

import { useEffect, useState } from "react";
import { cn } from "cn";

import { minutesToTime, timeToMinutes } from "@/lib/timezone";

import { loadFreeSlots, type SlotsResult } from "../actions";

const STEP = 15;

type Props = {
  professionalId: string;
  professionalName: string;
  date: string;
  durationMin: number;
  /** Consulta sendo editada (o horário dela conta como livre). */
  excludeId: string | null;
  /** Início escolhido ("HH:MM"). */
  value: string | null;
  /** Início e duração escolhidos na grade. */
  onChange: (time: string, durationMin: number) => void;
  error?: string;
};

/**
 * Grade de horários do dia, de 15 em 15 min, igual à do compromisso: clique no
 * início e depois no fim. Horário ocupado (consulta, bloqueio ou já passou)
 * aparece desabilitado. Um clique só marca o início e mantém a duração atual.
 */
export function SlotPicker({ professionalId, professionalName, date, durationMin, excludeId, value, onChange, error }: Props) {
  const [outside, setOutside] = useState(false);
  // Depois de clicar no início, o próximo clique (igual ou depois) marca o fim.
  const [awaitingEnd, setAwaitingEnd] = useState(false);
  const queryKey = `${professionalId}|${date}|${excludeId}|${outside}`;
  const [loaded, setLoaded] = useState<{ key: string; result: SlotsResult } | null>(null);

  useEffect(() => {
    if (!professionalId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    let alive = true;
    // Livre de 15 em 15 min: a grade mostra cada quarto de hora.
    loadFreeSlots({ professionalId, date, durationMin: STEP, excludeId, outsideHours: outside }).then((result) => {
      if (alive) setLoaded({ key: queryKey, result });
    });
    return () => {
      alive = false;
    };
  }, [professionalId, date, excludeId, outside, queryKey]);

  const result = loaded?.key === queryKey ? loaded.result : null;
  const free = new Set((result?.groups.flatMap((g) => g.times) ?? []).map(timeToMinutes));
  const startMin = value ? timeToMinutes(value) : null;
  const endMark = startMin !== null && !awaitingEnd ? startMin + durationMin - STEP : null;

  // Faixa da grade: o dia do resultado, esticada para mostrar o que já está escolhido.
  let from = result?.window?.startMin ?? 8 * 60;
  let to = result?.window?.endMin ?? 18 * 60;
  for (const k of [startMin, endMark]) {
    if (k === null) continue;
    from = Math.min(from, Math.floor(k / 60) * 60);
    to = Math.max(to, Math.ceil((k + STEP) / 60) * 60);
  }
  const marks: number[] = [];
  for (let m = from; m < to; m += STEP) marks.push(m);

  const busyInside = startMin !== null && endMark !== null && marks.some((m) => m >= startMin && m <= endMark && !free.has(m));

  function click(m: number) {
    if (startMin !== null && awaitingEnd && m >= startMin) {
      setAwaitingEnd(false);
      onChange(minutesToTime(startMin), m + STEP - startMin);
      return;
    }
    setAwaitingEnd(true);
    onChange(minutesToTime(m), durationMin);
  }

  const noSchedule = result && !result.error && !outside && !result.hasSchedule;

  return (
    <div className="space-y-3" aria-busy={!result}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="text-sm font-medium" id="slots-label">
          Horário <span className="font-normal text-muted-foreground">(clique no início e depois no fim)</span>
        </span>
        <button
          type="button"
          onClick={() => setOutside((v) => !v)}
          className="text-sm font-medium text-primary underline-offset-4 hover:underline pointer-coarse:min-h-11"
        >
          {outside ? "Mostrar só o expediente" : "Mostrar fora do expediente"}
        </button>
      </div>

      {outside ? (
        <p role="status" className="rounded-lg border border-warning/40 bg-warning-soft px-3 py-2 text-[0.8125rem] text-warning">
          Mostrando das 6h às 22h, inclusive fora do expediente de {professionalName}.
        </p>
      ) : null}

      {!result ? (
        <p className="text-sm text-muted-foreground">Carregando horários…</p>
      ) : result.error ? (
        <p className="text-sm text-destructive">{result.error}</p>
      ) : noSchedule ? (
        <p className="rounded-lg border border-dashed px-3 py-4 text-center text-sm text-muted-foreground">
          {professionalName} não atende neste dia. Use &quot;Mostrar fora do expediente&quot; para marcar mesmo assim.
        </p>
      ) : !free.size && startMin === null ? (
        <p className="rounded-lg border border-dashed px-3 py-4 text-center text-sm text-muted-foreground">Nenhum horário livre neste dia.</p>
      ) : (
        <div role="group" aria-labelledby="slots-label" className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {marks.map((m) => {
            const isFree = free.has(m);
            const isStart = startMin === m;
            const isEnd = endMark !== null && endMark === m && endMark !== startMin;
            const inside = startMin !== null && endMark !== null && m > startMin && m < endMark;
            const label = minutesToTime(m);
            return (
              <button
                key={m}
                type="button"
                aria-pressed={isStart || isEnd || inside}
                aria-label={`${label}${isStart ? ", início" : isEnd ? ", fim" : ""}${isFree ? "" : ", ocupado"}`}
                disabled={!isFree && !isStart && !isEnd && !inside}
                onClick={() => click(m)}
                className={cn(
                  "h-10 rounded-lg border text-sm font-medium tabular-nums transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40 pointer-coarse:h-11",
                  isStart || isEnd
                    ? "border-primary bg-primary text-primary-foreground"
                    : inside
                      ? isFree
                        ? "border-primary/30 bg-primary/10 text-foreground"
                        : "border-destructive/40 bg-destructive-soft text-destructive"
                      : isFree
                        ? "border-input bg-card hover:bg-muted"
                        : "cursor-not-allowed border-transparent bg-muted text-muted-foreground/60 line-through",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {result && awaitingEnd && startMin !== null ? (
        <p role="status" className="text-[0.8125rem] text-muted-foreground">
          Início às {value}. Clique no horário do fim (ou deixe {durationMin} min).
        </p>
      ) : null}
      {result && startMin !== null && !free.has(startMin) && !busyInside ? (
        <p role="status" className="text-[0.8125rem] text-warning">
          {value} não está livre (ocupado, já passou ou fora do expediente). Escolha outro horário.
        </p>
      ) : null}
      {busyInside ? (
        <p role="status" className="text-[0.8125rem] text-warning">
          Há horário ocupado dentro do intervalo escolhido. Escolha outro início ou um fim mais cedo.
        </p>
      ) : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
