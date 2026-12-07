import Link from "next/link";
import { FileDown } from "lucide-react";
import { cn } from "cn";

import { buttonVariants } from "@/components/ui/button";
import { logAccess } from "@/features/audit/log";
import { faceLabel, type Face } from "@/features/clinical/odontogram";
import { formatIsoDate } from "@/lib/dates";
import { formatCurrency, formatDate } from "@/lib/format";
import { initials } from "@/lib/initials";

import { itemStatusLabels, OPEN_STATUSES } from "../labels";
import { getPlan } from "../queries";
import { PlanStatusBadge } from "./plan-status-badge";

const SHELL = "sticky top-4 flex flex-col overflow-hidden rounded-card bg-card shadow-card";

const receivableLabels: Record<string, string> = { open: "Em aberto", paid: "Pago", overdue: "Vencido", canceled: "Cancelado" };

/**
 * Orçamento aberto ao lado da lista (tela larga), no jeito de documento:
 * itens, total, pagamento e histórico. Aprovar, editar e marcar realizado
 * ficam na página do orçamento ("Abrir orçamento").
 */
export async function PlanDocument({ planId }: { planId: string }) {
  const detail = await getPlan(planId);
  if (!detail) return null;
  const { plan, items, receivables } = detail;
  await logAccess("view", "treatment_plans", plan.patient_id, plan.id);

  const decided = !OPEN_STATUSES.includes(plan.status) && plan.status !== "rejected";
  const counted = decided ? items.filter((i) => i.status === "approved" || i.status === "done") : items;
  const subtotal = counted.reduce((s, i) => s + i.price_cents, 0);
  const total = subtotal - plan.discount_cents;
  const patientName = plan.patients?.full_name ?? "";
  const headingId = `orcamento-${plan.id}`;

  const history = [
    plan.approved_at ? { text: plan.status === "partially_approved" ? "Aprovado em parte" : "Aprovado", when: formatDate(plan.approved_at), current: true } : null,
    { text: "Criado", when: [formatDate(plan.created_at), plan.professionals?.name].filter(Boolean).join(" · "), current: !plan.approved_at },
  ].filter((h) => h !== null);

  return (
    <article aria-labelledby={headingId} className={SHELL}>
      <header className="flex flex-wrap items-start justify-between gap-3 px-6 pt-6 pb-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <span aria-hidden className="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-tint-sky text-base font-extrabold text-tint-sky-foreground">
            {initials(patientName)}
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="type-label text-subtle-foreground">Orçamento</span>
            <h2 id={headingId} className="truncate text-[1.375rem] font-bold tracking-tight">
              {patientName}
            </h2>
            <p className="text-[0.8125rem] text-muted-foreground">
              {[
                `Feito por ${plan.professionals?.name ?? "—"} em ${formatDate(plan.created_at)}`,
                plan.valid_until && !decided ? `válido até ${formatIsoDate(plan.valid_until)}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>
        <PlanStatusBadge status={plan.status} />
      </header>

      <div className="px-6">
        <table className="w-full border-separate border-spacing-0 text-[0.8125rem]" aria-label="Itens do orçamento">
          <thead>
            <tr className="type-label text-subtle-foreground">
              <th scope="col" className="w-20 rounded-l-xl bg-muted px-2 py-2.5 text-left font-bold">
                Dente
              </th>
              <th scope="col" className="bg-muted px-2 py-2.5 text-left font-bold">
                Procedimento
              </th>
              <th scope="col" className="w-28 rounded-r-xl bg-muted px-2 py-2.5 text-right font-bold">
                Valor
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const rejected = item.status === "rejected";
              const note = [
                item.faces.length && item.tooth ? item.faces.map((f) => faceLabel(f as Face, item.tooth!)).join(", ") : null,
                decided || rejected ? itemStatusLabels[item.status] : null,
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <tr key={item.id} className={cn(rejected && "text-muted-foreground")}>
                  <td className="border-b border-border-soft px-2 py-3 align-middle">
                    <span className="inline-flex min-w-10 justify-center rounded-lg bg-muted px-2 py-1 text-xs font-extrabold tabular-nums">{item.tooth ?? "—"}</span>
                  </td>
                  <td className="border-b border-border-soft px-2 py-3 align-middle">
                    <span className={cn("block font-bold", rejected && "line-through")}>{item.description}</span>
                    {note ? <span className="block text-xs text-subtle-foreground">{note}</span> : null}
                  </td>
                  <td className={cn("border-b border-border-soft px-2 py-3 text-right align-middle font-bold tabular-nums", rejected && "line-through")}>
                    {formatCurrency(item.price_cents)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <dl className="ml-auto flex max-w-80 flex-col gap-2 pt-4 pb-1 text-[0.8125rem]">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{decided ? "Aprovado" : "Subtotal"}</dt>
            <dd className="font-bold tabular-nums">{formatCurrency(subtotal)}</dd>
          </div>
          {plan.discount_cents ? (
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Desconto</dt>
              <dd className="font-bold text-success tabular-nums">− {formatCurrency(plan.discount_cents)}</dd>
            </div>
          ) : null}
          <div className="flex items-baseline justify-between border-t border-border-soft pt-2.5">
            <dt className="font-bold">Total</dt>
            <dd className="text-2xl font-extrabold tracking-tight tabular-nums">{formatCurrency(total)}</dd>
          </div>
        </dl>
      </div>

      <div className="flex flex-wrap gap-5 px-6 pt-4 pb-5">
        {receivables.length ? (
          <section aria-labelledby={`${headingId}-pagamento`} className="flex min-w-60 flex-[1_1_16rem] flex-col gap-2">
            <h3 id={`${headingId}-pagamento`} className="type-label text-subtle-foreground">
              Pagamento{plan.payment_methods?.name ? ` · ${plan.payment_methods.name}` : ""}
            </h3>
            <ul className="flex flex-col gap-1.5">
              {receivables.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 rounded-2xl bg-muted px-3.5 py-2.5 text-[0.8125rem]">
                  <span className="flex flex-col">
                    <span className="font-bold tabular-nums">
                      {r.installment_total > 1 ? `${r.installment_number}/${r.installment_total}` : "À vista"} · vence {formatIsoDate(r.due_date)}
                    </span>
                    <span className={cn("text-xs", r.status === "overdue" ? "font-semibold text-destructive" : "text-subtle-foreground")}>
                      {receivableLabels[r.status] ?? r.status}
                    </span>
                  </span>
                  <span className="font-extrabold tabular-nums">{formatCurrency(r.amount_cents)}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section aria-labelledby={`${headingId}-historico`} className="flex min-w-52 flex-[1_1_13rem] flex-col">
          <h3 id={`${headingId}-historico`} className="mb-2.5 type-label text-subtle-foreground">
            Histórico
          </h3>
          <ol>
            {history.map((h, i) => (
              <li key={h.text} className="flex gap-3">
                <span className="flex flex-col items-center">
                  <span aria-hidden className={cn("size-3 shrink-0 rounded-full ring-4 ring-card", h.current ? "bg-primary" : "bg-subtle-foreground/60")} />
                  {i < history.length - 1 ? <span aria-hidden className="min-h-4 w-0.5 flex-1 bg-border-soft" /> : null}
                </span>
                <span className="-mt-1 flex flex-col pb-3.5">
                  <span className="text-[0.8125rem] font-semibold">{h.text}</span>
                  <span className="text-xs text-subtle-foreground tabular-nums">{h.when}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {plan.notes ? (
        <div className="px-6 pb-5">
          <h3 className="mb-1.5 type-label text-subtle-foreground">Observações</h3>
          <p className="whitespace-pre-line rounded-2xl bg-muted px-4 py-3 text-[0.8125rem]">{plan.notes}</p>
        </div>
      ) : null}

      <footer className="flex flex-wrap items-center justify-between gap-2 bg-muted px-6 py-3.5">
        <span className="flex flex-wrap gap-2">
          <a href={`/orcamentos/${plan.id}/pdf`} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <FileDown aria-hidden />
            PDF
          </a>
          <Link href={`/pacientes/${plan.patient_id}/documentos?novo=contract&orcamento=${plan.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
            Gerar contrato
          </Link>
        </span>
        <Link href={`/orcamentos/${plan.id}`} className={buttonVariants({ size: "sm" })}>
          Abrir orçamento
        </Link>
      </footer>
    </article>
  );
}

/** Enquanto o orçamento carrega. */
export function PlanDocumentSkeleton() {
  return (
    <div aria-hidden className={cn(SHELL, "h-[32rem] animate-pulse gap-4 p-6")}>
      <span className="h-12 w-64 rounded-2xl bg-muted" />
      <span className="h-9 rounded-xl bg-muted" />
      <span className="h-9 rounded-xl bg-muted" />
      <span className="h-9 rounded-xl bg-muted" />
    </div>
  );
}
