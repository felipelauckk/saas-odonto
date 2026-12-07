import path from "node:path";

import { Font } from "@react-pdf/renderer";

/**
 * Manrope nos PDFs (mesma tipografia da tela). Os arquivos ficam em
 * src/lib/pdf/fonts (licença SIL OFL, ver OFL.txt), gerados em pesos fixos a partir
 * da Manrope variável do Google Fonts (o react-pdf não lê fonte variável), e entram no pacote da
 * Vercel por `outputFileTracingIncludes` no next.config.ts.
 */
let registered = false;

export function registerPdfFonts() {
  if (registered) return;
  const dir = path.join(process.cwd(), "src/lib/pdf/fonts");
  Font.register({ family: "Manrope", src: path.join(dir, "Manrope-Regular.ttf") });
  Font.register({ family: "Manrope-SemiBold", src: path.join(dir, "Manrope-SemiBold.ttf") });
  Font.register({ family: "Manrope-Bold", src: path.join(dir, "Manrope-Bold.ttf") });
  Font.register({ family: "Manrope-ExtraBold", src: path.join(dir, "Manrope-ExtraBold.ttf") });
  // Sem hifenização automática (a padrão é a do inglês e quebra palavras em português).
  Font.registerHyphenationCallback((word) => [word]);
  registered = true;
}

/** Cores dos PDFs: as mesmas dos tokens da tela (globals.css), em hexadecimal. */
export const PDF_COLORS = {
  text: "#0d1424",
  muted: "#4c566b",
  faint: "#636c80",
  border: "#e6e9ef",
  brand: "#035e40",
  primary: "#00875a",
} as const;
