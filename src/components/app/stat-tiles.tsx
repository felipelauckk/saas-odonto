import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "cn";

export type StatTone = "sky" | "mint" | "lilac" | "peach" | "rose";

export type StatTile = {
  label: string;
  value: ReactNode;
  context?: ReactNode;
  icon: LucideIcon;
  tone: StatTone;
  /** Fundo no tom (o número que mais importa na tela). Um por tela. */
  accent?: boolean;
};

const TONE: Record<StatTone, { chip: string; tile: string }> = {
  sky: { chip: "bg-tint-sky text-tint-sky-foreground", tile: "bg-tint-sky" },
  mint: { chip: "bg-tint-mint text-tint-mint-foreground", tile: "bg-tint-mint" },
  lilac: { chip: "bg-tint-lilac text-tint-lilac-foreground", tile: "bg-tint-lilac" },
  peach: { chip: "bg-tint-peach text-tint-peach-foreground", tile: "bg-tint-peach" },
  rose: { chip: "bg-tint-rose text-tint-rose-foreground", tile: "bg-tint-rose" },
};

/** Indicadores compactos em linha (ícone à esquerda, número médio): resumo que não rouba a tela da lista. */
export function StatTiles({ items, label = "Indicadores" }: { items: readonly StatTile[]; label?: string }) {
  return (
    <ul aria-label={label} className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {items.map((s) => {
        const Icon = s.icon;
        return (
          <li
            key={s.label}
            className={cn("flex min-w-0 items-center gap-3.5 rounded-card px-4 py-3.5 shadow-card sm:px-4.5 sm:py-4", s.accent ? TONE[s.tone].tile : "bg-card")}
          >
            <span aria-hidden className={cn("hidden size-11 shrink-0 items-center sm:flex justify-center rounded-xl", s.accent ? "bg-card text-foreground" : TONE[s.tone].chip)}>
              <Icon className="size-5" strokeWidth={1.8} />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-[0.8125rem] font-semibold text-muted-foreground">{s.label}</span>
              <span className="text-2xl leading-tight font-bold tracking-[-0.02em] tabular-nums">{s.value}</span>
              {s.context ? <span className="text-xs text-subtle-foreground sm:truncate">{s.context}</span> : null}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
