"use client";

import type { ReactNode } from "react";
import { cn } from "cn";

import { SegmentedControl } from "@/components/app/segmented-control";
import { DialogTitle } from "@/components/ui/dialog";

/** Peças comuns do diálogo da agenda (Consulta e Compromisso). */

export type EntryTab = "consulta" | "compromisso";

/** Cabeçalho: abas "Consulta | Compromisso" (só ao criar) e o título. */
export function EntryHeader({ tab, onTab, title, description }: { tab: EntryTab; onTab?: (tab: EntryTab) => void; title: string; description?: string }) {
  return (
    <header className="space-y-3 px-5 pt-6 pb-4 pr-16 sm:px-7">
      {onTab ? (
        <SegmentedControl
          label="O que marcar"
          value={tab}
          onChange={onTab}
          options={[
            { value: "consulta", label: "Consulta" },
            { value: "compromisso", label: "Compromisso" },
          ]}
        />
      ) : null}
      <div className="space-y-1">
        <DialogTitle>{title}</DialogTitle>
        {description ? <p className="text-[0.84375rem] text-subtle-foreground">{description}</p> : null}
      </div>
    </header>
  );
}

/** Rodapé fixo (celular e tablet): resumo à esquerda, ações à direita. */
export function EntryFooter({ summary, children, className }: { summary: ReactNode; children: ReactNode; className?: string }) {
  return (
    <footer className={cn("flex flex-col gap-3 border-t bg-muted px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center", className)}>
      <p className="min-w-0 text-sm font-medium tabular-nums" aria-live="polite">
        {summary}
      </p>
      <div className="flex gap-2 sm:ml-auto">{children}</div>
    </footer>
  );
}

/**
 * Janela grande da agenda: formulário à esquerda e, no computador, coluna de
 * resumo à direita em fundo rebaixado com os botões. No celular e no tablet, o
 * resumo vira o rodapé fixo.
 */
export function EntryShell({
  header,
  children,
  summary,
  rows,
  asideExtra,
  actions,
}: {
  header: ReactNode;
  children: ReactNode;
  /** Resumo de uma linha (rodapé). */
  summary: ReactNode;
  /** Linhas do resumo (coluna da direita). */
  rows: { label: string; value: ReactNode }[];
  /** Controle que fica no resumo no computador (no celular aparece no formulário). */
  asideExtra?: ReactNode;
  /** Botões: Cancelar e a ação principal. */
  actions: ReactNode;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {header}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 pt-1 pb-6 sm:px-7">
          {children}
          {asideExtra ? <div className="lg:hidden">{asideExtra}</div> : null}
        </div>
        <EntryFooter summary={summary} className="lg:hidden">
          {actions}
        </EntryFooter>
      </div>
      <aside aria-label="Resumo" className="hidden w-[21.25rem] shrink-0 flex-col gap-4 bg-muted px-6 pt-7 pb-6 lg:flex">
        <h3 className="type-label text-subtle-foreground">Resumo</h3>
        <dl className="space-y-3">
          {rows.map((r) => (
            <div key={r.label} className="flex flex-col gap-0.5">
              <dt className="text-xs font-semibold text-subtle-foreground">{r.label}</dt>
              <dd className="text-sm font-semibold break-words">{r.value}</dd>
            </div>
          ))}
        </dl>
        {asideExtra}
        <div className="mt-auto flex flex-col-reverse gap-2 [&>*]:w-full">{actions}</div>
      </aside>
    </div>
  );
}

const weekdayShort = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "short", day: "2-digit", month: "2-digit" });

/** "Qui, 26/11" */
export function shortDate(date: string) {
  const parts = weekdayShort.formatToParts(new Date(`${date}T00:00:00Z`));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const wd = get("weekday").replace(".", "");
  return `${wd.charAt(0).toUpperCase()}${wd.slice(1)}, ${get("day")}/${get("month")}`;
}

/** Escolha única em pílulas (radiogroup). */
export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex h-10 items-center rounded-full border px-3.5 text-[0.8125rem] font-bold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-50 pointer-coarse:h-11",
              on ? "border-foreground bg-foreground text-background" : "border-input bg-card text-muted-foreground hover:bg-muted",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Section({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("space-y-4 border-t border-border-soft pt-5 first:border-t-0 first:pt-0", className)}>
      {title ? <h3 className="type-label text-subtle-foreground">{title}</h3> : null}
      {children}
    </section>
  );
}
