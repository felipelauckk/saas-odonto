import { describe, expect, it } from "vitest";

import { PROFESSIONAL_COLORS, professionalColor } from "./professional-colors";

describe("professionalColor", () => {
  it("cor da paleta volta ela mesma, sem diferenciar maiúsculas", () => {
    for (const c of PROFESSIONAL_COLORS) expect(professionalColor(c.value.toLowerCase())).toBe(c);
  });

  it("cores antigas vão para a mais próxima da paleta", () => {
    expect(professionalColor("#0e7490").label).toBe("Ciano");
    expect(professionalColor("#7c3aed").label).toBe("Violeta");
    expect(professionalColor("#16a34a").label).toBe("Verde");
    expect(professionalColor("#db2777").label).toBe("Rosa");
    expect(professionalColor("#2563eb").label).toBe("Azul");
    expect(professionalColor("#ea580c").label).toBe("Âmbar");
  });

  it("paleta do Redesign 2.0 vira a nova um para um", () => {
    const old = ["#17707F", "#5B49A8", "#A3560F", "#2E7D4F", "#B03A6C", "#2F5FB3"].map((c) => professionalColor(c.toLowerCase()).label);
    expect(old).toEqual(["Ciano", "Violeta", "Âmbar", "Verde", "Rosa", "Azul"]);
  });

  it("valor inválido usa a primeira cor", () => {
    expect(professionalColor(null)).toBe(PROFESSIONAL_COLORS[0]);
    expect(professionalColor("azul")).toBe(PROFESSIONAL_COLORS[0]);
  });
});
