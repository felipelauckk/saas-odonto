import { addDays } from "@/lib/timezone";

/** Grupos da tela de retornos: vencidos, que vencem até o fim do mês e os 30 dias seguintes. */
export type ReturnBucket = "overdue" | "month" | "next";

export const bucketLabels: Record<ReturnBucket, string> = {
  overdue: "Vencidos",
  month: "Vencem este mês",
  next: "Próximos 30 dias",
};

/** Último dia do mês de `date` (YYYY-MM-DD). */
export function endOfMonth(date: string): string {
  const [y, m] = date.split("-").map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${date.slice(0, 7)}-${String(last).padStart(2, "0")}`;
}

/** Até onde a tela busca retornos: 30 dias depois do fim do mês. */
export function horizon(today: string): string {
  return addDays(endOfMonth(today), 30);
}

/** Grupo de um retorno pendente, ou null se ainda está longe. */
export function bucketOf(dueDate: string, today: string): ReturnBucket | null {
  if (dueDate < today) return "overdue";
  const end = endOfMonth(today);
  if (dueDate <= end) return "month";
  if (dueDate <= addDays(end, 30)) return "next";
  return null;
}

/** Dias inteiros entre duas datas ISO (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** "6 meses", "mensal", "anual", "a cada 18 meses". */
export function intervalLabel(months: number | null): string | null {
  if (!months) return null;
  if (months === 1) return "mensal";
  if (months === 12) return "anual";
  return `${months} meses`;
}

/** Regra na lista "Lembrete automático": "todo mês", "a cada 6 meses", "a cada 12 meses". */
export function ruleLabel(months: number): string {
  return months === 1 ? "todo mês" : `a cada ${months} meses`;
}

/** Tempo aproximado: "3 dias", "2 semanas", "5 meses", "1 ano". */
export function spanLabel(days: number): string {
  const d = Math.max(0, days);
  if (d < 14) return d === 1 ? "1 dia" : `${d} dias`;
  if (d < 60) {
    const w = Math.floor(d / 7);
    return `${w} semanas`;
  }
  if (d < 365) {
    const m = Math.floor(d / 30);
    return m === 1 ? "1 mês" : `${m} meses`;
  }
  const y = Math.floor(d / 365);
  return y === 1 ? "1 ano" : `${y} anos`;
}

/** "venceu há 3 meses", "vence hoje", "vence em 5 dias". */
export function dueLabel(dueDate: string, today: string): string {
  const diff = daysBetween(today, dueDate);
  if (diff === 0) return "vence hoje";
  if (diff < 0) return `venceu há ${spanLabel(-diff)}`;
  return `vence em ${spanLabel(diff)}`;
}

/** "Lembrete há 12 dias", "Lembrete hoje", "Nunca lembrado". */
export function lastContactLabel(notifiedOn: string | null, today: string): string {
  if (!notifiedOn) return "Nunca lembrado";
  const diff = daysBetween(notifiedOn, today);
  if (diff <= 0) return "Lembrete hoje";
  if (diff === 1) return "Lembrete ontem";
  return `Lembrete há ${spanLabel(diff)}`;
}
