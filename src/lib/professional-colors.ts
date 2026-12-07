/**
 * Cores de profissional na agenda: pares forte/suave da paleta Arcada.
 * O profissional escolhe uma delas, não uma cor livre. Cores gravadas antes do
 * redesign são mostradas pela cor da paleta mais próxima (o banco não muda).
 */
/** `value` forte (ponto, barra), `soft` fundo claro, `ink` texto sobre o fundo claro. */
export type ProfessionalColor = { value: string; soft: string; ink: string; label: string };

/** Paleta fixa do Redesign 3.0 (docs/design/REDESIGN-3.md > "Cor do profissional"). */
export const PROFESSIONAL_COLORS: readonly ProfessionalColor[] = [
  { value: "#00875A", soft: "#E3F6ED", ink: "#05603F", label: "Verde" },
  { value: "#2563EB", soft: "#E8EFFF", ink: "#1D4ED8", label: "Azul" },
  { value: "#6D28D9", soft: "#F1EBFF", ink: "#5B21B6", label: "Violeta" },
  { value: "#DB2777", soft: "#FCE7F3", ink: "#9D174D", label: "Rosa" },
  { value: "#D97706", soft: "#FFF1D6", ink: "#8A5300", label: "Âmbar" },
  { value: "#0891B2", soft: "#E0F5FA", ink: "#0E6377", label: "Ciano" },
];

function rgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Paleta do Redesign 2.0 → cor nova, um para um (Petróleo e Verde antigos não viram a mesma cor). */
const LEGACY: Record<string, string> = {
  "#17707F": "Ciano",
  "#5B49A8": "Violeta",
  "#A3560F": "Âmbar",
  "#2E7D4F": "Verde",
  "#B03A6C": "Rosa",
  "#2F5FB3": "Azul",
};

/** Cor da paleta: a antiga pela tabela acima; a livre pela mais próxima (distância RGB com pesos perceptuais). */
export function professionalColor(hex: string | null | undefined): ProfessionalColor {
  const fallback = PROFESSIONAL_COLORS[0]!;
  const legacy = hex ? LEGACY[hex.trim().toUpperCase()] : undefined;
  if (legacy) return PROFESSIONAL_COLORS.find((p) => p.label === legacy) ?? fallback;
  const c = hex ? rgb(hex) : null;
  if (!c) return fallback;
  let best = fallback;
  let bestD = Infinity;
  for (const p of PROFESSIONAL_COLORS) {
    const [r, g, b] = rgb(p.value)!;
    const rm = (c[0] + r) / 2;
    const d = (2 + rm / 256) * (c[0] - r) ** 2 + 4 * (c[1] - g) ** 2 + (2 + (255 - rm) / 256) * (c[2] - b) ** 2;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}
