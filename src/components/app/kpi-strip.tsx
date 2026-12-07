import type { ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "cn";

import { Sparkline } from "./sparkline";

export type KpiTint = "sky" | "mint" | "lilac" | "peach" | "rose";

export type Kpi = {
  label: string;
  value: ReactNode;
  /** Variação já formatada (ex.: "+12%"); o tom diz se é melhora ou piora. */
  delta?: { text: string; tone: "up" | "down" | "flat" } | null;
  trend?: readonly number[];
  context?: ReactNode;
  /** Torna o indicador um link para a tela de detalhe. */
  href?: string;
  /** Ícone pequeno ao lado do rótulo, num quadrado no tom pastel. */
  icon?: LucideIcon;
  tint?: KpiTint;
  /** O número mais importante da tela: cartão com degradê. Um por tela. */
  highlight?: boolean;
};

const DELTA = {
  up: "bg-success-soft text-success",
  down: "bg-destructive-soft text-destructive",
  flat: "bg-muted text-muted-foreground",
} as const;

/** Cor do ícone e do brilho no topo do cartão. */
const TINT: Record<KpiTint, { ink: string; glow: string }> = {
  sky: { ink: "text-tint-sky-foreground", glow: "var(--tint-sky)" },
  mint: { ink: "text-tint-mint-foreground", glow: "var(--tint-mint)" },
  lilac: { ink: "text-tint-lilac-foreground", glow: "var(--tint-lilac)" },
  peach: { ink: "text-tint-peach-foreground", glow: "var(--tint-peach)" },
  rose: { ink: "text-tint-rose-foreground", glow: "var(--tint-rose)" },
};

function KpiBody({ k }: { k: Kpi }) {
  const Icon = k.icon;
  const hero = k.highlight;
  const tint = TINT[k.tint ?? "sky"];
  return (
    <>
      {k.delta ? (
        <span
          className={cn(
            "absolute top-3.5 right-3.5 rounded-full px-2 py-0.5 text-[0.71875rem] font-bold tabular-nums",
            hero ? "bg-white/18 text-white" : DELTA[k.delta.tone],
          )}
        >
          {k.delta.text}
        </span>
      ) : null}
      {Icon ? (
        <span
          className={cn(
            "flex size-[2.875rem] shrink-0 items-center justify-center rounded-[0.9375rem]",
            hero ? "bg-white/18 text-white" : cn("bg-card shadow-[0_0_0_1px_var(--border),0_6px_14px_-8px_rgb(13_20_36/0.25)]", tint.ink),
          )}
          aria-hidden
        >
          <Icon className="size-5" strokeWidth={1.8} />
        </span>
      ) : null}
      <span className={cn("mt-2 text-[0.84375rem] font-semibold", hero ? "text-white/90" : "text-muted-foreground")}>{k.label}</span>
      <span className="type-kpi whitespace-nowrap">{k.value}</span>
      {k.trend ? <Sparkline values={k.trend} className={cn("mt-1", hero && "text-white")} /> : null}
      {k.context ? <span className={cn("text-[0.78125rem]", hero ? "text-white/90" : "text-subtle-foreground")}>{k.context}</span> : null}
    </>
  );
}

/** Brilho suave da cor do indicador no topo do cartão (o de destaque usa o degradê). */
function glow(k: Kpi) {
  if (k.highlight) return undefined;
  return { backgroundImage: `radial-gradient(220px 110px at 50% -10%, ${TINT[k.tint ?? "sky"].glow} 0%, transparent 70%)` };
}

/** Indicadores em cartões brancos; o de destaque (se houver) ganha o degradê da marca. */
export function KpiStrip({ items, className, label = "Indicadores" }: { items: readonly Kpi[]; className?: string; label?: string }) {
  const hasHero = items.some((k) => k.highlight);
  const cols = items.length;
  return (
    <ul
      aria-label={label}
      className={cn(
        "grid gap-4 sm:grid-cols-2",
        cols >= 4 ? "lg:grid-cols-4" : cols === 3 ? "lg:grid-cols-3" : "",
        // Sobra um cartão sozinho na última linha do tablet? Ele ocupa a linha toda (o destaque já ocupa uma).
        hasHero
          ? "sm:[&>li:last-child:nth-child(even)]:col-span-2 lg:[&>li:last-child:nth-child(even)]:col-span-1"
          : "sm:[&>li:last-child:nth-child(odd)]:col-span-2 lg:[&>li:last-child:nth-child(odd)]:col-span-1",
        className,
      )}
    >
      {items.map((k) => {
        const cell = cn(
          "relative flex h-full flex-1 flex-col items-center gap-0.5 rounded-card px-4.5 pt-5.5 pb-5 text-center shadow-card",
          k.highlight ? "bg-hero text-white" : "bg-card",
        );
        return (
          // No celular e no tablet o destaque ocupa a linha toda; no computador, uma coluna como os outros.
          <li key={k.label} className={cn("flex min-w-0", k.highlight && "sm:col-span-2 lg:col-span-1")}>
            {k.href ? (
              <Link
                href={k.href}
                style={glow(k)}
                className={cn(
                  cell,
                  "outline-none transition-[box-shadow,transform] hover:-translate-y-px focus-visible:ring-3 focus-visible:ring-ring/50",
                  !k.highlight && "hover:shadow-[0_1px_2px_rgb(13_20_36/0.05),0_14px_32px_-16px_rgb(13_20_36/0.22)]",
                )}
              >
                <KpiBody k={k} />
              </Link>
            ) : (
              <div className={cell} style={glow(k)}>
                <KpiBody k={k} />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
