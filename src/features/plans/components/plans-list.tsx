import Link from "next/link";
import { cn } from "cn";

import { SelectableLink } from "@/components/app/selectable-link";
import { formatCurrency, formatDate } from "@/lib/format";
import { professionalColor } from "@/lib/professional-colors";

import type { PlanStatus } from "../labels";
import { PlanStatusBadge } from "./plan-status-badge";

type Row = {
  id: string;
  status: PlanStatus;
  total_cents: number;
  discount_cents: number;
  created_at: string;
  patients: { full_name: string } | null;
  professionals: { name: string; color: string } | null;
  treatment_items?: { description: string; position: number }[];
};

/** "Implante" ou "Implante e mais 2": o primeiro item dá nome ao orçamento. */
function itemsSummary(items: Row["treatment_items"]) {
  const first = [...(items ?? [])].sort((a, b) => a.position - b.position)[0]?.description;
  if (!items || !first) return null;
  return items.length === 1 ? first : `${first} e mais ${items.length - 1}`;
}

type Props = {
  plans: Row[];
  showPatient?: boolean;
  /** Com o painel do orçamento ao lado (tela larga): qual está aberto e como abrir outro. */
  selectedId?: string | null;
  selectHref?: (id: string) => string;
};

const ITEM =
  "flex flex-col gap-1 rounded-2xl bg-muted px-4 py-3 outline-none transition-colors hover:bg-accent/60 focus-visible:ring-3 focus-visible:ring-ring/50 xl:aria-[current=true]:bg-accent xl:aria-[current=true]:shadow-[inset_0_0_0_1.5px_var(--primary)]";

export function PlansList({ plans, showPatient = true, selectedId = null, selectHref }: Props) {
  return (
    <ul className="flex flex-col gap-1.5 rounded-card bg-card p-2 shadow-card sm:p-3">
      {plans.map((p) => {
        const summary = itemsSummary(p.treatment_items);
        const body = (
          <>
            <span className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2.5">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: p.professionals ? professionalColor(p.professionals.color).value : "var(--input)" }}
                  aria-hidden
                />
                <span className="truncate font-bold">{showPatient ? p.patients?.full_name : `Orçamento de ${formatDate(p.created_at)}`}</span>
              </span>
              <span className="shrink-0 font-extrabold tabular-nums">{formatCurrency(p.total_cents - p.discount_cents)}</span>
            </span>
            <span className="flex items-center justify-between gap-3 pl-5">
              <span className="min-w-0 truncate text-[0.8125rem] text-subtle-foreground">
                {[summary, p.professionals?.name, showPatient ? formatDate(p.created_at) : null].filter(Boolean).join(" · ")}
              </span>
              <PlanStatusBadge status={p.status} />
            </span>
          </>
        );
        return (
          <li key={p.id}>
            {selectHref ? (
              <SelectableLink href={`/orcamentos/${p.id}`} selectHref={selectHref(p.id)} selected={p.id === selectedId} className={ITEM}>
                {body}
              </SelectableLink>
            ) : (
              <Link href={`/orcamentos/${p.id}`} className={cn(ITEM)}>
                {body}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
