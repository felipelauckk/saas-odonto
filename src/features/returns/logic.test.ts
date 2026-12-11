import { describe, expect, it } from "vitest";

import { bucketOf, dueLabel, endOfMonth, horizon, intervalLabel, lastContactLabel, ruleLabel, spanLabel } from "./logic";

describe("retornos", () => {
  it("fim do mês, inclusive fevereiro de ano bissexto", () => {
    expect(endOfMonth("2026-12-11")).toBe("2026-12-31");
    expect(endOfMonth("2028-02-03")).toBe("2028-02-29");
    expect(horizon("2026-12-11")).toBe("2027-01-30");
  });

  it("separa em vencidos, deste mês e dos 30 dias seguintes", () => {
    const today = "2026-12-11";
    expect(bucketOf("2026-12-10", today)).toBe("overdue");
    expect(bucketOf("2026-12-11", today)).toBe("month");
    expect(bucketOf("2026-12-31", today)).toBe("month");
    expect(bucketOf("2027-01-30", today)).toBe("next");
    expect(bucketOf("2027-01-31", today)).toBeNull();
  });

  it("rótulos de intervalo, prazo e contato", () => {
    expect(intervalLabel(6)).toBe("6 meses");
    expect(intervalLabel(1)).toBe("mensal");
    expect(intervalLabel(12)).toBe("anual");
    expect(intervalLabel(null)).toBeNull();
    expect(ruleLabel(1)).toBe("todo mês");
    expect(ruleLabel(6)).toBe("a cada 6 meses");
    expect(spanLabel(9)).toBe("9 dias");
    expect(spanLabel(21)).toBe("3 semanas");
    expect(spanLabel(95)).toBe("3 meses");
    expect(spanLabel(400)).toBe("1 ano");
    expect(dueLabel("2026-09-01", "2026-12-11")).toBe("venceu há 3 meses");
    expect(dueLabel("2026-12-11", "2026-12-11")).toBe("vence hoje");
    expect(dueLabel("2026-12-16", "2026-12-11")).toBe("vence em 5 dias");
    expect(lastContactLabel(null, "2026-12-11")).toBe("Nunca lembrado");
    expect(lastContactLabel("2026-12-10", "2026-12-11")).toBe("Lembrete ontem");
    expect(lastContactLabel("2026-11-29", "2026-12-11")).toBe("Lembrete há 12 dias");
  });
});
