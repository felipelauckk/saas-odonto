"use client";

import { useMemo, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FlaskConical, Plus } from "lucide-react";
import { cn } from "cn";

import { FormMessage } from "@/components/forms/form-message";
import { SimpleSelect } from "@/components/forms/simple-select";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { avatarTint, initials } from "@/lib/initials";
import { toWhatsAppNumber } from "@/lib/messaging/render";

import { moveOrder } from "../actions";
import { isLabLate, jobAction, jobStatus, jobTab, jobTabLabels, labMessage, stepLabels, stepStages, type JobTab, type JobTone } from "../logic";
import type { ProstheticOrder } from "../queries";
import { OrderDetails } from "./order-details";
import { OrderForm, type OrderOptions } from "./order-form";

const TABS: JobTab[] = ["active", "ready", "delivered"];
/** Nomes curtos das abas no celular (as três cabem lado a lado). */
const jobTabShort: Record<JobTab, string> = { active: "Andamento", ready: "Prova", delivered: "Entregues" };

const TONE: Record<JobTone, string> = {
  late: "bg-destructive-soft text-destructive",
  soon: "bg-info-soft text-info-foreground",
  ready: "bg-success-soft text-success",
  today: "bg-warning-soft text-warning",
  neutral: "bg-muted text-muted-foreground",
};

const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

function pieceLabel(o: ProstheticOrder) {
  if (!o.teeth.length) return o.workType;
  return `${o.workType} · ${o.teeth.length === 1 ? "dente" : "dentes"} ${o.teeth.join(", ")}`;
}

function labLine(o: ProstheticOrder) {
  if (o.kind === "aligner") return `Alinhadores · ${o.alignersDelivered} de ${o.alignerTotal ?? 0} placas`;
  const lab = o.labName ?? "Sem laboratório";
  if (o.stage === "sent" && o.expectedReturnOn) return `${lab} · prometida para ${dm(o.expectedReturnOn)}`;
  if ((o.stage === "try_in" || o.stage === "ready") && o.returnedOn) return `${lab} · voltou em ${dm(o.returnedOn)}`;
  return lab;
}

type Dialog = { kind: "new" } | { kind: "edit" | "view"; id: string } | null;

type Props = {
  orders: ProstheticOrder[];
  options: OrderOptions;
  today: string;
  canManage: boolean;
  /** Título e resumo da tela (do servidor). */
  heading: ReactNode;
  /** Indicadores (do servidor). */
  stats: ReactNode;
  /** Lateral: laboratórios e números do mês (do servidor). */
  aside: ReactNode;
};

/** Tela de próteses: cabeçalho com "Nova prótese", lista por situação com a barra de etapas e a lateral. */
export function ProstheticsWorkspace({ orders, options, today, canManage, heading, stats, aside }: Props) {
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialog>(null);
  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t, orders.filter((o) => jobTab(o) === t).length])) as Record<JobTab, number>, [orders]);
  const [tab, setTab] = useState<JobTab>("active");
  const [lab, setLab] = useState("all");
  const [pro, setPro] = useState("all");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const proName = useMemo(() => new Map(options.professionals.map((p) => [p.id, p.name])), [options.professionals]);
  const labsInUse = useMemo(() => options.labs.filter((l) => orders.some((o) => o.labId === l.id)), [options.labs, orders]);
  const prosInUse = useMemo(() => options.professionals.filter((p) => orders.some((o) => o.professionalId === p.id)), [options.professionals, orders]);

  const visible = orders
    .filter((o) => jobTab(o) === tab && (lab === "all" || o.labId === lab) && (pro === "all" || o.professionalId === pro))
    // Atrasadas primeiro; depois pela data prevista.
    .sort((a, b) => Number(isLabLate(b, today)) - Number(isLabLate(a, today)) || (a.expectedReturnOn ?? "9999").localeCompare(b.expectedReturnOn ?? "9999"));
  const selected = dialog && dialog.kind !== "new" ? orders.find((o) => o.id === dialog.id) : null;

  const run = (fn: () => Promise<{ error?: string }>) =>
    startTransition(async () => {
      setError(null);
      const r = await fn();
      if (r.error) setError(r.error);
    });

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        {heading}
        <div className="flex flex-wrap gap-2">
          {canManage ? (
            <Link href="/configuracoes/laboratorios" className={buttonVariants({ variant: "outline" })}>
              <FlaskConical aria-hidden />
              Laboratórios
            </Link>
          ) : null}
          <Button onClick={() => setDialog({ kind: "new" })}>
            <Plus aria-hidden />
            Nova prótese
          </Button>
        </div>
      </header>

      {stats}

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-label="Trabalhos" className="min-w-0 rounded-card bg-card shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
            <div role="tablist" aria-label="Situação dos trabalhos" className="grid w-full grid-cols-3 rounded-lg bg-muted p-1 sm:inline-flex sm:w-auto">
              {TABS.map((t) => {
                const on = t === tab;
                return (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    aria-label={`${jobTabLabels[t]}, ${counts[t]}`}
                    onClick={() => setTab(t)}
                    className={cn(
                      "inline-flex h-9 min-w-0 shrink-0 items-center justify-center gap-1.5 rounded-md px-2 text-[0.8125rem] sm:gap-2 sm:px-3.5 font-bold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11",
                      on ? "bg-foreground text-background shadow-segment" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span className="sm:hidden">{jobTabShort[t]}</span>
                    <span className="hidden sm:inline">{jobTabLabels[t]}</span>
                    <span className={cn("text-xs tabular-nums", on ? "text-background/70" : "text-subtle-foreground")}>{counts[t]}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex w-full gap-2 sm:w-auto">
              {labsInUse.length > 1 ? (
                <SimpleSelect
                  id="prosthetics-lab"
                  aria-label="Laboratório"
                  value={lab}
                  onChange={setLab}
                  options={[{ value: "all", label: "Laboratório: todos" }, ...labsInUse.map((l) => ({ value: l.id, label: l.name }))]}
                  className="w-full sm:w-48 data-[size=default]:h-10 pointer-coarse:data-[size=default]:h-11"
                />
              ) : null}
              {prosInUse.length > 1 ? (
                <SimpleSelect
                  id="prosthetics-pro"
                  aria-label="Dentista"
                  value={pro}
                  onChange={setPro}
                  options={[{ value: "all", label: "Dentista: todos" }, ...prosInUse.map((p) => ({ value: p.id, label: p.name }))]}
                  className="w-full sm:w-44 data-[size=default]:h-10 pointer-coarse:data-[size=default]:h-11"
                />
              ) : null}
            </div>
          </div>

          {error ? (
            <div className="px-4 pb-3 sm:px-5">
              <FormMessage state={{ status: "error", message: error }} />
            </div>
          ) : null}

          {visible.length ? (
            <ul className="divide-y divide-border-soft border-t border-border-soft">
              {visible.map((o) => (
                <JobRow key={o.id} order={o} today={today} proName={o.professionalId ? proName.get(o.professionalId) : undefined} pending={pending} onOpen={() => setDialog({ kind: "view", id: o.id })} onMove={(s) => run(() => moveOrder(o.id, s))} />
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-center gap-2 border-t border-border-soft px-6 py-14 text-center">
              <span className="flex size-11 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <FlaskConical className="size-5" aria-hidden />
              </span>
              <p className="font-bold">Nenhum trabalho aqui</p>
              <p className="max-w-sm text-sm text-muted-foreground">
                {orders.length ? "Troque a aba ou os filtros para ver os outros." : "Registre a moldagem em “Nova prótese” para acompanhar o trabalho até a entrega."}
              </p>
            </div>
          )}
        </section>
        {aside}
      </div>

      <Dialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className="sm:max-w-2xl">
          {dialog?.kind === "new" ? (
            <>
              <DialogHeader><DialogTitle>Nova prótese</DialogTitle></DialogHeader>
              <OrderForm options={options} today={today} onDone={() => { setDialog(null); router.refresh(); }} />
            </>
          ) : selected && dialog?.kind === "edit" ? (
            <>
              <DialogHeader><DialogTitle>Editar pedido</DialogTitle></DialogHeader>
              <OrderForm order={selected} options={options} today={today} onDone={() => setDialog({ kind: "view", id: selected.id })} />
            </>
          ) : selected ? (
            <OrderDetails order={selected} today={today} canManage={canManage} pending={pending} onEdit={() => setDialog({ kind: "edit", id: selected.id })} run={run} />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

type RowProps = {
  order: ProstheticOrder;
  today: string;
  proName: string | undefined;
  pending: boolean;
  onOpen: () => void;
  onMove: (stage: ProstheticOrder["stage"]) => void;
};

function JobRow({ order: o, today, proName, pending, onOpen, onMove }: RowProps) {
  const status = jobStatus(o, today);
  const action = jobAction(o, today);
  const late = status.tone === "late";
  const current = stepStages.indexOf(o.stage);
  const wa = toWhatsAppNumber(o.labPhone);

  const actionButton =
    action === "charge_lab" && wa ? (
      <a
        href={`https://wa.me/${wa}?text=${encodeURIComponent(labMessage(o, true))}`}
        target="_blank"
        rel="noreferrer"
        aria-label={`Cobrar laboratório sobre ${o.patientName}`}
        className={cn(buttonVariants({ variant: "outline", size: "sm" }), "border-destructive/60 text-destructive hover:bg-destructive-soft")}
      >
        Cobrar laboratório
      </a>
    ) : action === "schedule_try_in" || action === "schedule_delivery" ? (
      <Link href={`/agenda?paciente=${o.patientId}`} aria-label={`${action === "schedule_try_in" ? "Agendar prova" : "Agendar entrega"} de ${o.patientName}`} className={buttonVariants({ size: "sm" })}>
        {action === "schedule_try_in" ? "Agendar prova" : "Agendar entrega"}
      </Link>
    ) : (
      <Button variant="outline" size="sm" onClick={onOpen} aria-label={`${action === "deliver_aligners" ? "Entregar placas" : "Ver pedido"} de ${o.patientName}`}>
        {action === "deliver_aligners" ? "Entregar placas" : "Ver pedido"}
      </Button>
    );

  return (
    <li className="space-y-3 px-4 py-4 sm:px-5">
      <div className="flex items-start gap-3">
        <span aria-hidden className={cn("flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-bold", avatarTint(o.patientId))}>
          {initials(o.patientName)}
        </span>
        <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 flex-col text-left outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md">
          <span className="truncate font-bold hover:underline">{o.patientName}</span>
          <span className="truncate text-xs text-muted-foreground">
            {pieceLabel(o)}
            {proName ? ` · ${proName}` : ""}
          </span>
          {/* No celular, a situação fica embaixo do nome. */}
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 sm:hidden">
            <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-bold", TONE[status.tone])}>{status.label}</span>
            <span className="text-xs text-subtle-foreground">{labLine(o)}</span>
          </span>
        </button>
        <span className="hidden min-w-0 shrink-0 flex-col items-end gap-1 text-right sm:flex sm:max-w-[16rem]">
          <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-bold", TONE[status.tone])}>{status.label}</span>
          <span className="truncate text-xs text-subtle-foreground">{labLine(o)}</span>
        </span>
        <span className="shrink-0">{actionButton}</span>
      </div>

      {current >= 0 ? (
        <ol aria-label={`Etapas de ${o.patientName}: ${stepLabels[o.stage]}`} className="grid grid-cols-[repeat(5,minmax(0,1fr))_auto] sm:pl-[3.25rem]">
          {stepStages.map((s, i) => {
            const done = i < current;
            const isCurrent = i === current;
            return (
              <li key={s} className="flex min-w-0 flex-col gap-1.5">
                <span className="flex items-center">
                  <button
                    type="button"
                    disabled={pending || isCurrent}
                    aria-current={isCurrent ? "step" : undefined}
                    aria-label={isCurrent ? `${stepLabels[s]} (etapa atual)` : `Mudar ${o.patientName} para ${stepLabels[s]}`}
                    onClick={() => onMove(s)}
                    className="-m-2.5 flex size-[2.125rem] shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default pointer-coarse:-m-3.5 pointer-coarse:size-11"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "block size-3.5 rounded-full transition-colors",
                        done && "bg-primary",
                        isCurrent && (late ? "bg-card ring-4 ring-destructive-soft inset-ring-4 inset-ring-destructive" : "bg-card ring-4 ring-accent inset-ring-4 inset-ring-primary"),
                        !done && !isCurrent && "bg-card inset-ring-2 inset-ring-border hover:inset-ring-primary",
                      )}
                    />
                  </button>
                  {i < stepStages.length - 1 ? <span aria-hidden className={cn("mx-1 h-[3px] flex-1 rounded-full", done ? "bg-primary" : "bg-border-soft")} /> : null}
                </span>
                <span
                  className={cn(
                    "hidden truncate pr-1 text-[0.71875rem] sm:block",
                    isCurrent ? cn("font-extrabold", late ? "text-destructive" : "text-foreground") : done ? "font-semibold text-muted-foreground" : "font-semibold text-subtle-foreground",
                  )}
                >
                  {stepLabels[s]}
                </span>
              </li>
            );
          })}
        </ol>
      ) : null}
    </li>
  );
}
