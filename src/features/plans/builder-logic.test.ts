import { describe, expect, it } from "vitest";

import { formatIsoDate } from "@/lib/dates";
import { formatCurrency } from "@/lib/format";

import { addDaysIso, planWhatsAppText, uncoveredSuggestions } from "./builder-logic";

describe("avisos do odontograma no orçamento", () => {
  it("mostra só o que ainda não tem item para o dente", () => {
    const suggestions = [
      { tooth: 24, faces: ["D" as const], condition: "caries" as const },
      { tooth: 36, faces: ["O" as const], condition: "caries" as const },
      { tooth: 18, faces: [], condition: "missing" as const },
    ];
    const r = uncoveredSuggestions(suggestions, [{ tooth: 36 }, { tooth: null }]);
    expect(r.map((s) => s.tooth)).toEqual([24, 18]);
  });
});

describe("validade e mensagem do orçamento", () => {
  it("soma dias atravessando o mês e o ano", () => {
    expect(addDaysIso("2026-12-02", 15)).toBe("2026-12-17");
    expect(addDaysIso("2026-12-20", 15)).toBe("2027-01-04");
  });

  it("monta a mensagem com itens, desconto, total e validade", () => {
    const text = planWhatsAppText({
      patientName: "Marcelo Dias",
      clinicName: "Clínica Sorriso",
      items: [
        { description: "Extração", tooth: 36, priceCents: 40_000 },
        { description: "Tomografia", tooth: null, priceCents: 160_000 },
      ],
      discountCents: 10_000,
      validUntil: "2026-12-17",
      money: formatCurrency,
      date: formatIsoDate,
    });
    expect(text).toContain("Olá, Marcelo! Segue o seu orçamento na Clínica Sorriso:");
    expect(text).toContain("• Extração (dente 36): R$ 400,00");
    expect(text).toContain("• Tomografia: R$ 1.600,00");
    expect(text).toContain("Desconto: R$ 100,00");
    expect(text).toContain("Total: R$ 1.900,00");
    expect(text).toContain("Válido até 17/12/2026.");
  });

  it("sem desconto não mostra subtotal nem desconto", () => {
    const text = planWhatsAppText({
      patientName: "Ana",
      clinicName: "C",
      items: [{ description: "Limpeza", tooth: null, priceCents: 15_000 }],
      discountCents: 0,
      validUntil: null,
      money: formatCurrency,
      date: formatIsoDate,
    });
    expect(text).not.toContain("Desconto");
    expect(text).not.toContain("Válido");
  });
});
