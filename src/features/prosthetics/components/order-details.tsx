"use client";

import { useState } from "react";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { cn } from "cn";

import { Button, buttonVariants } from "@/components/ui/button";
import { DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/format";
import { toWhatsAppNumber } from "@/lib/messaging/render";

import { deliverAligners, launchLabPayable, moveOrder } from "../actions";
import { stageLabels, type ProstheticStage } from "../labels";
import { alignerStatus, isLabLate, labMessage } from "../logic";
import type { ProstheticOrder } from "../queries";

const br = (d: string) => d.split("-").reverse().join("/");

type Props = {
  order: ProstheticOrder;
  today: string;
  canManage: boolean;
  pending: boolean;
  onEdit: () => void;
  run: (fn: () => Promise<{ error?: string }>) => void;
};

/** Pedido completo: dados, placas dos alinhadores, etapa (inclusive cancelar) e ações. */
export function OrderDetails({ order: o, today, canManage, pending, onEdit, run }: Props) {
  const [count, setCount] = useState("2");
  const aligner = alignerStatus(o, today);
  const wa = toWhatsAppNumber(o.labPhone);
  const late = isLabLate(o, today);
  return (
    <div className="space-y-4">
      <DialogHeader>
        <DialogTitle>{o.workType}</DialogTitle>
      </DialogHeader>
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <dt className="text-muted-foreground">Paciente</dt>
        <dd><Link href={`/pacientes/${o.patientId}`} className="hover:underline">{o.patientName}</Link></dd>
        {o.labName ? (<><dt className="text-muted-foreground">Laboratório</dt><dd>{o.labName}</dd></>) : null}
        {o.teeth.length ? (<><dt className="text-muted-foreground">Dentes</dt><dd>{o.teeth.join(", ")}</dd></>) : null}
        {o.shade || o.material ? (<><dt className="text-muted-foreground">Cor / material</dt><dd>{[o.shade, o.material].filter(Boolean).join(" · ")}</dd></>) : null}
        {o.sentOn ? (<><dt className="text-muted-foreground">Enviado em</dt><dd>{br(o.sentOn)}</dd></>) : null}
        {o.expectedReturnOn ? (<><dt className="text-muted-foreground">Retorno previsto</dt><dd className={late ? "font-medium text-destructive" : ""}>{br(o.expectedReturnOn)}</dd></>) : null}
        {o.returnedOn ? (<><dt className="text-muted-foreground">Voltou em</dt><dd>{br(o.returnedOn)}</dd></>) : null}
        <dt className="text-muted-foreground">Custo</dt>
        <dd className="tabular-nums">{formatCurrency(o.costCents)}{o.payableId ? " · lançado em contas a pagar" : ""}</dd>
        {o.planItemLabel ? (<><dt className="text-muted-foreground">Item do orçamento</dt><dd>{o.planItemLabel}</dd></>) : null}
      </dl>
      {o.notes ? <p className="whitespace-pre-line text-sm">{o.notes}</p> : null}

      {aligner || o.kind === "aligner" ? (
        <div className="space-y-2 rounded-lg border p-3 text-sm">
          <p className="font-medium">Alinhadores: {o.alignersDelivered} de {o.alignerTotal} placas entregues · troca a cada {o.alignerChangeDays} dias</p>
          {aligner ? <p className={aligner.needsDelivery ? "text-warning" : "text-muted-foreground"}>{aligner.finished ? `Tratamento previsto até ${br(aligner.endsOn)}.` : `Placas entregues duram até ${br(aligner.runsOutOn)} (placa ${aligner.currentAligner} hoje).`}</p> : null}
          {o.alignersDelivered < (o.alignerTotal ?? 0) ? (
            <div className="flex items-end gap-2">
              <Input aria-label="Placas entregues agora" inputMode="numeric" className="w-20" value={count} onChange={(e) => setCount(e.target.value)} />
              <Button size="sm" disabled={pending} onClick={() => run(() => deliverAligners(o.id, Number(count)))}>Registrar entrega de placas</Button>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="space-y-1.5">
        <p className="text-sm font-medium" id="po-stage">Etapa</p>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby="po-stage">
          {(["impression", "sent", "try_in", "adjustment", "ready", "delivered", "canceled"] as ProstheticStage[]).map((s) => (
            <button key={s} type="button" disabled={pending} aria-pressed={o.stage === s} onClick={() => o.stage !== s && run(() => moveOrder(o.id, s))}
              className={cn("h-8 rounded-md border px-3 text-sm disabled:opacity-60 pointer-coarse:h-11", o.stage === s ? (s === "canceled" ? "border-destructive bg-destructive/10 text-destructive" : "border-primary bg-primary text-primary-foreground") : "hover:bg-muted")}>
              {stageLabels[s]}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {wa ? (
          <a href={`https://wa.me/${wa}?text=${encodeURIComponent(labMessage(o, late))}`} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <MessageCircle aria-hidden />
            WhatsApp do laboratório
          </a>
        ) : null}
        {canManage && !o.payableId && o.costCents > 0 && o.labName ? (
          <Button variant="outline" size="sm" disabled={pending} onClick={() => run(() => launchLabPayable(o.id))}>Lançar em contas a pagar</Button>
        ) : null}
        <Button variant="ghost" size="sm" onClick={onEdit}>Editar</Button>
      </div>
    </div>
  );
}
