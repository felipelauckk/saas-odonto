import { utcToZoned } from "@/lib/timezone";

/** Situações de consulta que ainda vão acontecer (não cancelada, sem falta, não concluída). */
export const UPCOMING_STATUSES = ["scheduled", "confirmed", "arrived", "in_progress"] as const;

export type UpcomingSummary = { count: number; next: { startsAt: string; professional: string | null } | null };

/** "Tem 1 consulta marcada: 17/12 às 09:00 com Dr. Bruno. Confira a agenda antes de inativar." */
export function upcomingNotice({ count, next }: UpcomingSummary): string | null {
  if (!count || !next) return null;
  const { date, time } = utcToZoned(next.startsAt);
  const when = `${date.slice(8, 10)}/${date.slice(5, 7)} às ${time}${next.professional ? ` com ${next.professional}` : ""}`;
  return count === 1
    ? `Tem 1 consulta marcada: ${when}. Confira a agenda antes de inativar.`
    : `Tem ${count} consultas marcadas; a próxima é ${when}.`;
}
