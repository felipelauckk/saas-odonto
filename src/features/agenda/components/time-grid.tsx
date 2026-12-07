"use client";

import { cn } from "cn";

import { minutesToTime } from "@/lib/timezone";

import { periodOf } from "../advanced";

const STEP = 15;
const PERIODS = { morning: "Manhã", afternoon: "Tarde", evening: "Noite" } as const;

export type TimeCell = {
  /** Início ou fim marcado (verde cheio). */
  edge: "start" | "end" | null;
  /** Entre o início e o fim (verde claro). */
  inside: boolean;
  /** Ocupado (consulta, bloqueio, já passou): apagado e riscado. */
  busy: boolean;
};

/**
 * Grade de 15 em 15 min dividida em Manhã, Tarde e Noite (8 colunas no
 * computador, 4 no celular). Usada na Nova consulta e no Novo compromisso.
 */
export function TimeGrid({ marks, cell, onPick, labelledBy }: { marks: number[]; cell: (m: number) => TimeCell; onPick: (m: number) => void; labelledBy: string }) {
  const groups = (["morning", "afternoon", "evening"] as const)
    .map((period) => ({ period, marks: marks.filter((m) => periodOf(m) === period) }))
    .filter((g) => g.marks.length);
  return (
    <div role="group" aria-labelledby={labelledBy} className="space-y-3">
      {groups.map((g) => (
        <div key={g.period} className="space-y-1.5">
          <p className="text-xs font-bold text-muted-foreground">
            {PERIODS[g.period]}{" "}
            <span className="font-medium text-subtle-foreground">
              · {minutesToTime(g.marks[0]!)}–{minutesToTime(Math.min(g.marks.at(-1)! + STEP, 24 * 60 - 1))}
            </span>
          </p>
          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
            {g.marks.map((m) => {
              const c = cell(m);
              const label = minutesToTime(m);
              const selected = c.edge !== null || c.inside;
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`${label}${c.edge === "start" ? ", início" : c.edge === "end" ? ", fim" : ""}${c.busy ? ", ocupado" : ""}`}
                  disabled={c.busy && !selected}
                  onClick={() => onPick(m)}
                  className={cn(
                    "h-10 rounded-[0.6875rem] border text-[0.8125rem] font-bold tabular-nums transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40 pointer-coarse:h-11",
                    c.edge
                      ? "border-transparent bg-primary text-primary-foreground shadow-[0_8px_16px_-10px_rgb(0_135_90/0.55)]"
                      : c.inside
                        ? c.busy
                          ? "border-transparent bg-destructive-soft text-destructive"
                          : "border-transparent bg-accent text-accent-foreground"
                        : c.busy
                          ? "cursor-not-allowed border-transparent bg-muted text-subtle-foreground line-through opacity-60"
                          : "border-input bg-card hover:bg-muted",
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
