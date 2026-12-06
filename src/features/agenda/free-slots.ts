/**
 * Horários livres num dia, em minutos desde a meia-noite (fuso de São Paulo).
 * Usado pela grade da "Nova consulta" e pelo agendamento online.
 */

import { addDays, minutesToTime, startOfWeek, weekdayOf, zonedToUtc } from "@/lib/timezone";

import { periodOf } from "./advanced";

export type Range = { startMin: number; endMin: number };

/** Faixa liberada por "Mostrar fora do expediente". */
export const OUTSIDE_HOURS: Range = { startMin: 6 * 60, endMin: 22 * 60 };

/**
 * Inícios possíveis dentro das janelas (expediente), a cada `stepMin`, em que
 * a consulta inteira (`durationMin`) cabe sem encostar em nada ocupado.
 * `earliestMin` corta o que já passou (hoje) ou a antecedência mínima.
 */
export function slotStarts(input: { windows: Range[]; busy: Range[]; durationMin: number; stepMin: number; earliestMin?: number }): number[] {
  const out = new Set<number>();
  const { busy, durationMin, stepMin } = input;
  const earliest = input.earliestMin ?? -Infinity;
  for (const w of input.windows) {
    for (let t = w.startMin; t + durationMin <= w.endMin; t += stepMin) {
      if (t < earliest) continue;
      if (busy.some((b) => b.startMin < t + durationMin && b.endMin > t)) continue;
      out.add(t);
    }
  }
  return [...out].sort((a, b) => a - b);
}

export type SlotGroup = { period: "morning" | "afternoon" | "evening"; label: string; times: string[] };

const GROUP_LABELS = { morning: "Manhã", afternoon: "Tarde", evening: "Noite" } as const;

/** Manhã (até 12h), Tarde (até 18h) e Noite, como na lista de espera. Períodos vazios saem. */
export function groupByPeriod(starts: number[]): SlotGroup[] {
  const groups: SlotGroup[] = (["morning", "afternoon", "evening"] as const).map((period) => ({ period, label: GROUP_LABELS[period], times: [] }));
  for (const m of starts) groups.find((g) => g.period === periodOf(m))!.times.push(minutesToTime(m));
  return groups.filter((g) => g.times.length);
}

/** Intervalo UTC recortado ao dia (minutos desde a meia-noite local), ou null se não toca o dia. */
export function clipToDay(start: number, end: number, dayStartMs: number): Range | null {
  const startMin = Math.max(0, Math.floor((start - dayStartMs) / 60_000));
  const endMin = Math.min(24 * 60, Math.ceil((end - dayStartMs) / 60_000));
  return endMin > startMin ? { startMin, endMin } : null;
}

// Horas livres por dia (faixa da semana na Nova consulta) ----------------------------------

const QUARTER = 15;

export type WeekSchedule = { weekday: number; startMin: number; endMin: number };
/** Consulta (com `status`) ou bloqueio/evento (com `kind`), em UTC. */
export type WeekBusy = { startsAt: string; endsAt: string; status?: string; kind?: string };
export type DayFree = {
  date: string;
  /** off: sem expediente; past: já passou; open: tem expediente (freeMin pode ser 0 = lotado). */
  state: "off" | "past" | "open";
  freeMin: number;
};

/** Ocupa a agenda? Cancelada, falta e evento (só lembrete) não ocupam. */
function occupies(b: WeekBusy): boolean {
  if (b.kind && b.kind !== "block") return false;
  return b.status !== "canceled" && b.status !== "no_show";
}

/** Dias mostrados na semana da data: segunda a sábado; domingo só se houver expediente no domingo. */
export function weekDays(date: string, schedules: WeekSchedule[]): string[] {
  const monday = startOfWeek(date);
  const days = [0, 1, 2, 3, 4, 5].map((i) => addDays(monday, i));
  if (schedules.some((s) => s.weekday === 0)) days.push(addDays(monday, 6));
  return days;
}

/**
 * Tempo livre de cada dia, em quartos de hora, com a mesma conta da grade:
 * expediente menos consultas e bloqueios, sem o que já passou hoje.
 */
export function freeMinutesByDay(input: { days: string[]; schedules: WeekSchedule[]; busy: WeekBusy[]; now: { date: string; minutes: number } }): DayFree[] {
  const busy = input.busy.filter(occupies);
  return input.days.map((date) => {
    const windows = input.schedules.filter((s) => s.weekday === weekdayOf(date)).map(({ startMin, endMin }) => ({ startMin, endMin }));
    if (!windows.length) return { date, state: "off", freeMin: 0 };
    if (date < input.now.date) return { date, state: "past", freeMin: 0 };
    const dayStart = zonedToUtc(date, "00:00").getTime();
    const dayBusy = busy.map((b) => clipToDay(Date.parse(b.startsAt), Date.parse(b.endsAt), dayStart)).filter((r): r is Range => r !== null);
    const starts = slotStarts({
      windows,
      busy: dayBusy,
      durationMin: QUARTER,
      stepMin: QUARTER,
      earliestMin: date === input.now.date ? input.now.minutes : undefined,
    });
    return { date, state: "open", freeMin: starts.length * QUARTER };
  });
}

/** "5h30 livres", "1h livre", "45 min livres", "lotado". */
export function freeLabel(minutes: number): string {
  if (minutes <= 0) return "lotado";
  if (minutes < 60) return `${minutes} min livres`;
  const h = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `${h}h${rest ? String(rest).padStart(2, "0") : ""} ${h === 1 ? "livre" : "livres"}`;
}
