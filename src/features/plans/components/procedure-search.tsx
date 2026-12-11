"use client";

import { forwardRef, useId, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { cn } from "cn";

import { formatCurrency } from "@/lib/format";

export type SearchProcedure = { id: string; name: string; price_cents: number; applies_to_tooth: boolean; category: string | null };

const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

type Props = {
  procedures: SearchProcedure[];
  onPick: (procedure: SearchProcedure) => void;
  placeholder?: string;
};

/**
 * Campo "Adicionar procedimento": busca (sem acento) na tabela de preços da
 * clínica e inclui com Enter ou clique. Setas mudam a opção destacada.
 */
export const ProcedureSearch = forwardRef<HTMLInputElement, Props>(function ProcedureSearch(
  { procedures, onPick, placeholder = "Adicionar procedimento: buscar na tabela" },
  ref,
) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  // Abre para cima quando falta espaço embaixo na tela (campo perto do rodapé).
  const [above, setAbove] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  function show() {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (rect) {
      const below = window.innerHeight - rect.bottom;
      setAbove(below < 300 && rect.top > below);
    }
    setOpen(true);
  }

  const list = useMemo(() => {
    const q = normalize(query.trim());
    return procedures.filter((p) => !q || normalize(p.name).includes(q) || normalize(p.category ?? "").includes(q)).slice(0, 30);
  }, [procedures, query]);
  const current = Math.min(active, Math.max(list.length - 1, 0));

  function pick(p: SearchProcedure) {
    onPick(p);
    setQuery("");
    setActive(0);
    setOpen(false);
  }

  return (
    <div ref={wrapRef} className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-4 size-4.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input
        ref={ref}
        type="text"
        role="combobox"
        aria-label="Adicionar procedimento"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && list.length ? `${listId}-${current}` : undefined}
        value={query}
        placeholder={placeholder}
        autoComplete="off"
        onFocus={show}
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          if (!open) show();
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (!open) show();
            setActive((i) => Math.min(i + 1, list.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            const p = list[current];
            if (open && p) pick(p);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        className="h-12 w-full rounded-xl border border-input bg-card pr-4 pl-11 text-[0.9375rem] outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25"
      />
      {open ? (
        <ul
          id={listId}
          role="listbox"
          aria-label="Procedimentos da tabela"
          className={cn("absolute inset-x-0 z-30 max-h-72", above ? "bottom-full mb-1.5" : "top-full mt-1.5", "overflow-y-auto rounded-2xl bg-popover p-1.5 text-popover-foreground shadow-[0_24px_60px_-24px_rgb(13_20_36/0.45)]")}
        >
          {list.length ? (
            list.map((p, i) => (
              <li
                key={p.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === current}
                // Mantém o foco no campo para continuar digitando depois de incluir.
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(p)}
                className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 py-1.5", i === current && "bg-muted")}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{p.name}</span>
                  <span className="block text-xs text-muted-foreground">{p.applies_to_tooth ? "Por dente" : (p.category ?? "Geral")}</span>
                </span>
                <span className="text-[0.8125rem] font-semibold tabular-nums">{p.price_cents ? formatCurrency(p.price_cents) : "sem preço"}</span>
              </li>
            ))
          ) : (
            <li className="px-3 py-4 text-center text-[0.8125rem] text-muted-foreground">Nenhum procedimento com esse nome.</li>
          )}
        </ul>
      ) : null}
    </div>
  );
});
