"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CheckCircle2, ChevronLeft, ClipboardCheck, FileDown, FileSignature, Pencil, Send, XCircle } from "lucide-react";
import { cn } from "cn";

import { FormMessage } from "@/components/forms/form-message";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatIsoDate } from "@/lib/dates";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";

import { faceLabel, type Face } from "@/features/clinical/odontogram";

import { registerItemSession, setItemDone, setPlanStatus, undoItemSession } from "../actions";
import { itemStatusLabels, OPEN_STATUSES, type ItemStatus, type PlanStatus } from "../labels";
import { ApproveForm } from "./approve-form";
import { PlanStatusBadge } from "./plan-status-badge";
import { LabCostInput } from "@/features/commissions/components/lab-cost-input";

type Props = {
  plan: {
    id: string;
    status: PlanStatus;
    total_cents: number;
    discount_cents: number;
    installments: number;
    notes: string | null;
    valid_until: string | null;
    created_at: string;
    approved_at: string | null;
    patientId: string;
    patientName: string;
    professionalName: string;
    paymentMethodName: string | null;
  };
  items: {
    id: string;
    description: string;
    tooth: number | null;
    faces: string[];
    price_cents: number;
    lab_cost_cents: number;
    status: ItemStatus;
    done_at: string | null;
    sessions_planned: number;
    plan_item_sessions: { done_at: string | null }[];
  }[];
  receivables: { id: string; amount_cents: number; due_date: string; installment_number: number; installment_total: number; status: string }[];
  paymentMethods: { id: string; name: string }[];
  canMarkDone: boolean;
  canEditLab?: boolean;
};

const sessionsDone = (item: { plan_item_sessions: { done_at: string | null }[] }) => item.plan_item_sessions.filter((s) => s.done_at).length;

const receivableLabels: Record<string, string> = { open: "Em aberto", paid: "Pago", overdue: "Vencido", canceled: "Cancelado" };

export function PlanDetailView({ plan, items, receivables, paymentMethods, canMarkDone, canEditLab = false }: Props) {
  const [dialog, setDialog] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const open = OPEN_STATUSES.includes(plan.status);
  const decided = !open && plan.status !== "rejected";

  const run = (fn: () => Promise<{ error?: string }>) =>
    startTransition(async () => {
      setError(null);
      const result = await fn();
      if (result.error) setError(result.error);
      else setDialog(null);
    });

  const approvedTotal = items.filter((i) => i.status === "approved" || i.status === "done").reduce((s, i) => s + i.price_cents, 0);

  const subtotal = decided ? approvedTotal : plan.total_cents;
  const total = subtotal - plan.discount_cents;
  const actionClass = "w-full justify-start";

  // Sem overflow-hidden no cartão, igual ao Novo orçamento (cantos ficam na coluna da direita).
  return (
    <div className="rounded-[1.75rem] bg-card shadow-card lg:grid lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="min-w-0 space-y-7 p-5 sm:p-8">
        <header className="space-y-3">
          <Link
            href={`/pacientes/${plan.patientId}/orcamentos`}
            className="inline-flex items-center gap-1 text-[0.8125rem] font-semibold text-muted-foreground hover:text-foreground pointer-coarse:min-h-11"
          >
            <ChevronLeft className="size-4" aria-hidden />
            {plan.patientName}
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="type-display">Orçamento</h1>
            <PlanStatusBadge status={plan.status} />
          </div>
          <p className="text-[0.9375rem] text-muted-foreground">
            {plan.patientName} · {plan.professionalName} · criado em {formatDate(plan.created_at)}
            {plan.approved_at ? ` · aprovado em ${formatDate(plan.approved_at)}` : ""}
          </p>
        </header>

        {error ? <FormMessage state={{ status: "error", message: error }} /> : null}

        <section aria-label="Itens do orçamento" className="rounded-2xl border border-border-soft">
          <div
            aria-hidden
            className="hidden grid-cols-[6.5rem_minmax(0,1fr)_8.5rem] gap-3 rounded-t-2xl bg-muted px-4 py-3 type-label text-subtle-foreground sm:grid"
          >
            <span>Dente</span>
            <span>Procedimento</span>
            <span className="text-right">Valor</span>
          </div>
          <ul className="divide-y divide-border-soft">
            {items.map((item) => {
              const done = item.status === "done";
              const markable = canMarkDone && (item.status === "approved" || done);
              const inProgress = item.status === "approved" || done;
              const meta = [
                item.tooth ? `Dente ${item.tooth}${item.faces.length ? ` · ${item.faces.map((f) => faceLabel(f as Face, item.tooth!)).join(", ")}` : ""}` : null,
                decided ? itemStatusLabels[item.status] : null,
                done && item.done_at ? `em ${formatDateTime(item.done_at)}` : null,
                item.sessions_planned > 1 ? `${Math.min(sessionsDone(item), item.sessions_planned)} de ${item.sessions_planned} sessões` : null,
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <li key={item.id} className={cn("px-4 py-3", item.status === "rejected" && "text-muted-foreground")}>
                  <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 sm:grid-cols-[6.5rem_minmax(0,1fr)_8.5rem]">
                    <span
                      className={cn(
                        "flex h-10 items-center justify-center rounded-xl bg-muted text-[0.8125rem] font-bold tabular-nums",
                        !item.tooth && "text-muted-foreground",
                      )}
                      aria-hidden
                    >
                      {item.tooth ?? "–"}
                    </span>
                    <div className="flex min-w-0 items-center gap-3">
                      {markable ? (
                        <Checkbox
                          aria-label={`${item.description}: realizado`}
                          checked={done}
                          disabled={pending}
                          onCheckedChange={(c) => run(() => setItemDone(item.id, c === true))}
                        />
                      ) : null}
                      <div className="min-w-0">
                        <p className={cn("text-[0.9375rem] font-semibold", item.status === "rejected" && "line-through")}>{item.description}</p>
                        {meta ? <p className="text-[0.8125rem] text-muted-foreground">{meta}</p> : null}
                      </div>
                    </div>
                    <span className="col-start-2 text-[0.9375rem] font-bold tabular-nums sm:col-start-auto sm:text-right">{formatCurrency(item.price_cents)}</span>
                  </div>
                  {(canMarkDone && item.sessions_planned > 1 && inProgress) || (canEditLab && inProgress) ? (
                    <div className="mt-2 flex flex-wrap items-center gap-2 sm:pl-[7.25rem]">
                      {canMarkDone && item.sessions_planned > 1 && inProgress ? (
                        <>
                          {item.status === "approved" ? (
                            <Button type="button" variant="outline" size="sm" className="rounded-full" disabled={pending} onClick={() => run(() => registerItemSession(item.id))} aria-label={`Registrar sessão: ${item.description}`}>
                              Registrar sessão
                            </Button>
                          ) : null}
                          {sessionsDone(item) > 0 ? (
                            <Button type="button" variant="ghost" size="sm" className="rounded-full" disabled={pending} onClick={() => run(() => undoItemSession(item.id))} aria-label={`Desfazer última sessão: ${item.description}`}>
                              Desfazer
                            </Button>
                          ) : null}
                        </>
                      ) : null}
                      {canEditLab && inProgress ? <LabCostInput itemId={item.id} initialCents={item.lab_cost_cents} label={item.description} /> : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>

        {canMarkDone && decided ? (
          <p className="-mt-4 text-[0.8125rem] text-muted-foreground">Marque os itens realizados. O orçamento conclui quando todos os aprovados forem feitos.</p>
        ) : null}

        {receivables.length ? (
          <section className="space-y-3" aria-labelledby="parcelas">
            <h2 id="parcelas" className="text-sm font-semibold">
              Parcelas{plan.paymentMethodName ? ` · ${plan.paymentMethodName}` : ""}
            </h2>
            <ul className="divide-y divide-border-soft rounded-2xl border border-border-soft">
              {receivables.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span>
                    {r.installment_total > 1 ? `${r.installment_number}/${r.installment_total} · ` : ""}vence {formatIsoDate(r.due_date)}
                  </span>
                  <span className="flex items-center gap-3">
                    <Badge variant={r.status === "paid" ? "outline" : r.status === "overdue" ? "destructive" : "secondary"}>
                      {receivableLabels[r.status] ?? r.status}
                    </Badge>
                    <span className="font-semibold tabular-nums">{formatCurrency(r.amount_cents)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {plan.notes ? (
          <section className="space-y-2" aria-labelledby="observacao">
            <h2 id="observacao" className="text-sm font-semibold">
              Observação para o paciente
            </h2>
            <p className="whitespace-pre-line rounded-2xl bg-muted px-4 py-3 text-[0.9375rem]">{plan.notes}</p>
          </section>
        ) : null}
      </div>

      <aside aria-label="Resumo do orçamento" className="flex flex-col gap-5 rounded-b-[1.75rem] bg-muted p-5 sm:p-8 lg:rounded-none lg:rounded-r-[1.75rem]">
        <p className="type-label text-subtle-foreground">Total</p>
        <dl className="space-y-3 text-[0.9375rem]">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">{decided ? "Aprovado" : "Subtotal"}</dt>
            <dd className="font-bold tabular-nums">{formatCurrency(subtotal)}</dd>
          </div>
          {plan.discount_cents ? (
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Desconto</dt>
              <dd className="font-bold text-success tabular-nums">- {formatCurrency(plan.discount_cents)}</dd>
            </div>
          ) : null}
          <div className="flex items-baseline justify-between gap-3 border-t border-border pt-4">
            <dt className="font-semibold">Total</dt>
            <dd className="text-[2rem] leading-tight font-bold tracking-tight tabular-nums">{formatCurrency(total)}</dd>
          </div>
        </dl>
        <dl className="space-y-1.5 text-[0.8125rem]">
          {plan.valid_until && open ? (
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Válido até</dt>
              <dd className="font-semibold">{formatIsoDate(plan.valid_until)}</dd>
            </div>
          ) : null}
          {decided && plan.paymentMethodName ? (
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Pagamento</dt>
              <dd className="font-semibold">
                {plan.paymentMethodName}
                {plan.installments > 1 ? ` · ${plan.installments}x` : ""}
              </dd>
            </div>
          ) : null}
        </dl>

        <div className="mt-auto space-y-2.5 pt-2">
          {open ? (
            <Button size="lg" className="w-full" onClick={() => setDialog("approve")}>
              <CheckCircle2 aria-hidden />
              Aprovar
            </Button>
          ) : null}
          {plan.status === "draft" ? (
            <Button variant="outline" className={cn(actionClass, "bg-card")} disabled={pending} onClick={() => run(() => setPlanStatus(plan.id, "presented"))}>
              <Send aria-hidden />
              Marcar como apresentado
            </Button>
          ) : null}
          {open ? (
            <Link href={`/orcamentos/${plan.id}/editar`} className={cn(buttonVariants({ variant: "outline" }), actionClass, "bg-card")}>
              <Pencil aria-hidden />
              Editar
            </Link>
          ) : null}
          <a href={`/orcamentos/${plan.id}/pdf`} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "outline" }), actionClass, "bg-card")}>
            <FileDown aria-hidden />
            PDF
          </a>
          <Link href={`/pacientes/${plan.patientId}/documentos?novo=contract&orcamento=${plan.id}`} className={cn(buttonVariants({ variant: "outline" }), actionClass, "bg-card")}>
            <FileSignature aria-hidden />
            Gerar contrato
          </Link>
          <Link href={`/pacientes/${plan.patientId}/documentos?novo=consent&orcamento=${plan.id}`} className={cn(buttonVariants({ variant: "outline" }), actionClass, "bg-card")}>
            <ClipboardCheck aria-hidden />
            Termo de consentimento
          </Link>
          {open ? (
            <Button variant="ghost" className={cn(actionClass, "text-destructive hover:text-destructive")} onClick={() => setDialog("reject")}>
              <XCircle aria-hidden />
              Recusar
            </Button>
          ) : null}
        </div>
      </aside>

      <Dialog open={dialog !== null} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
          {dialog === "approve" ? (
            <>
              <DialogHeader>
                <DialogTitle>Aprovar orçamento</DialogTitle>
                <DialogDescription>As parcelas vão para o financeiro como contas a receber.</DialogDescription>
              </DialogHeader>
              <ApproveForm
                planId={plan.id}
                initialDiscountCents={plan.discount_cents}
                items={items}
                paymentMethods={paymentMethods}
                onDone={() => setDialog(null)}
                onCancel={() => setDialog(null)}
              />
            </>
          ) : null}
          {dialog === "reject" ? (
            <>
              <DialogHeader>
                <DialogTitle>Recusar orçamento?</DialogTitle>
                <DialogDescription>O orçamento fica guardado como recusado e não gera cobrança.</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDialog(null)}>
                  Voltar
                </Button>
                <Button variant="destructive" disabled={pending} onClick={() => run(() => setPlanStatus(plan.id, "rejected"))}>
                  Recusar
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
