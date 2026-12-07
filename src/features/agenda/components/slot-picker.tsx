"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

import { minutesToTime, timeToMinutes } from "@/lib/timezone";

import { loadFreeSlots, type SlotsResult } from "../actions";

import { durationLabel } from "./appointment-procedures";
import { TimeGrid } from "./time-grid";

const STEP = 15;

type Props = {
  professionalId: string;
  professionalName: string;
  date: string;
  /** Duração escolhida (fim − início); null enquanto só o início está marcado. */
  durationMin: number | null;
  /** Consulta sendo editada (o horário dela conta como livre). */
  excludeId: string | null;
  /** Início escolhido ("HH:MM"). */
  value: string | null;
  /** Início e duração escolhidos na grade (duração null = falta o fim). */
  onChange: (time: string, durationMin: number | null) => void;
  error?: string;
};

/**
 * Grade de horários do dia, de 15 em 15 min, igual à do compromisso: o 1º clique
 * marca o início e o 2º (igual ou depois) marca o fim; não há duração pronta.
 * Horário ocupado (consulta, bloqueio ou já passou) aparece desabilitado.
 */
export function SlotPicker({ professionalId, professionalName, date, durationMin, excludeId, value, onChange, error }: Props) {
  const [outside, setOutside] = useState(false);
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
  // Só o início marcado: o próximo clique (igual ou depois) marca o fim.
  const awaitingEnd = startMin !== null && durationMin === null;
  const endMark = startMin !== null && durationMin !== null ? startMin + durationMin - STEP : null;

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
    if (startMin !== null && awaitingEnd && m >= startMin) onChange(minutesToTime(startMin), m + STEP - startMin);
    // Antes do início, ou com o intervalo já completo: recomeça a escolha.
    else onChange(minutesToTime(m), null);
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
        <TimeGrid
          labelledBy="slots-label"
          marks={marks}
          onPick={click}
          cell={(m) => {
            const isStart = startMin === m;
            const isEnd = endMark !== null && endMark === m && endMark !== startMin;
            return {
              edge: isStart ? "start" : isEnd ? "end" : null,
              inside: startMin !== null && endMark !== null && m > startMin && m < endMark,
              busy: !free.has(m),
            };
          }}
        />
      )}

      {startMin !== null && durationMin !== null ? (
        <p role="status" className="inline-flex min-h-9 items-center gap-2 rounded-full bg-accent px-3.5 text-[0.84375rem] font-bold text-accent-foreground">
          <Clock className="size-4" aria-hidden />
          Das {value} às {minutesToTime(Math.min(startMin + durationMin, 24 * 60 - 1))} · {durationLabel(durationMin)}
        </p>
      ) : awaitingEnd ? (
        <p role="status" className="text-[0.8125rem] text-muted-foreground">
          Início às {value}. Clique no horário do fim.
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
