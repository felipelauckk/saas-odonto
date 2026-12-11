import type { Face, ToothCondition } from "@/features/clinical/odontogram";

type SuggestionLike = { tooth: number; faces: Face[]; condition: ToothCondition };

/**
 * Achados do odontograma (cárie, ausência...) que o orçamento ainda não cobre:
 * some o aviso quando algum item já é para aquele dente.
 */
export function uncoveredSuggestions<S extends SuggestionLike>(suggestions: S[], items: { tooth: number | null }[]): S[] {
  const covered = new Set(items.map((i) => i.tooth).filter((t): t is number => t !== null));
  return suggestions.filter((s) => !covered.has(s.tooth));
}

/** Data (AAAA-MM-DD) somada de dias, sem fuso: é uma data de calendário. */
export function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

/** Prazos prontos de validade do orçamento, em dias. */
export const VALIDITY_DAYS = [7, 15, 30, 60] as const;

type MessageItem = { description: string; tooth: number | null; priceCents: number };

/**
 * Mensagem do orçamento para o WhatsApp do paciente: itens, desconto, total e
 * validade. O valor vem já formatado por `money` (R$ no padrão brasileiro).
 */
export function planWhatsAppText(input: {
  patientName: string;
  clinicName: string;
  items: MessageItem[];
  discountCents: number;
  validUntil: string | null;
  money: (cents: number) => string;
  date: (iso: string) => string;
}): string {
  const { patientName, clinicName, items, discountCents, validUntil, money, date } = input;
  const first = patientName.trim().split(/\s+/)[0] ?? patientName;
  const subtotal = items.reduce((s, i) => s + i.priceCents, 0);
  const lines = [
    `Olá, ${first}! Segue o seu orçamento na ${clinicName}:`,
    "",
    ...items.map((i) => `• ${i.description}${i.tooth ? ` (dente ${i.tooth})` : ""}: ${money(i.priceCents)}`),
    "",
  ];
  if (discountCents > 0) {
    lines.push(`Subtotal: ${money(subtotal)}`, `Desconto: ${money(discountCents)}`);
  }
  lines.push(`Total: ${money(subtotal - discountCents)}`);
  if (validUntil) lines.push(`Válido até ${date(validUntil)}.`);
  lines.push("", "Qualquer dúvida, é só responder esta mensagem.");
  return lines.join("\n");
}
