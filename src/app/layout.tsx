import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";

import { BRAND } from "@/lib/brand";

import "./globals.css";

/** Manrope variável (200–800): títulos em 700, pesos leves no resto (Redesign 3.0). */
const manrope = Manrope({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: BRAND.name,
    template: `%s · ${BRAND.name}`,
  },
  description: "Gestão para clínicas odontológicas",
};

export const viewport: Viewport = {
  themeColor: "#035E40",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${manrope.variable} h-full antialiased`}>
      <body className="min-h-full bg-background">{children}</body>
    </html>
  );
}
