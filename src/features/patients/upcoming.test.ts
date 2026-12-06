import { describe, expect, it } from "vitest";

import { zonedToUtc } from "@/lib/timezone";

import { upcomingNotice } from "./upcoming";

const next = { startsAt: zonedToUtc("2026-12-17", "09:00").toISOString(), professional: "Dr. Bruno" };

describe("pacientes: aviso de consulta marcada ao inativar", () => {
  it("nenhuma consulta: sem aviso", () => {
    expect(upcomingNotice({ count: 0, next: null })).toBeNull();
  });
  it("uma consulta", () => {
    expect(upcomingNotice({ count: 1, next })).toBe("Tem 1 consulta marcada: 17/12 às 09:00 com Dr. Bruno. Confira a agenda antes de inativar.");
  });
  it("várias consultas: mostra a próxima", () => {
    expect(upcomingNotice({ count: 3, next })).toBe("Tem 3 consultas marcadas; a próxima é 17/12 às 09:00 com Dr. Bruno.");
  });
});
