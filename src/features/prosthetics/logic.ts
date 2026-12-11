import { addDays } from "@/lib/timezone";

import type { ProstheticKind, ProstheticStage } from "./labels";

export type OrderTiming = {
  kind: ProstheticKind;
  stage: ProstheticStage;
  expectedReturnOn: string | null;
  alignerTotal: number | null;
  alignerChangeDays: number | null;
  alignersDelivered: number;
  alignerStartedOn: string | null;
};

/** No laboratório e passou do retorno previsto. */
export function isLabLate(o: OrderTiming, today: string): boolean {
  return o.stage === "sent" && Boolean(o.expectedReturnOn) && o.expectedReturnOn! < today;
}

/** Ainda não voltou do laboratório: não marcar o paciente antes do retorno previsto. */
export function waitingLab(o: OrderTiming): boolean {
  return (o.stage === "impression" || o.stage === "sent") && Boolean(o.expectedReturnOn);
}

/**
 * Alinhadores: até quando duram as placas entregues e se é hora de entregar
 * as próximas (aviso 14 dias antes de acabarem).
 */
export function alignerStatus(o: OrderTiming, today: string, warnDays = 14) {
  if (o.kind !== "aligner" || !o.alignerTotal || !o.alignerChangeDays || !o.alignerStartedOn) return null;
  const runsOutOn = addDays(o.alignerStartedOn, o.alignersDelivered * o.alignerChangeDays);
  const finished = o.alignersDelivered >= o.alignerTotal;
  const currentAligner = Math.min(o.alignerTotal, Math.floor((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${o.alignerStartedOn}T00:00:00Z`)) / (o.alignerChangeDays * 86_400_000)) + 1);
  return {
    runsOutOn,
    finished,
    currentAligner: Math.max(1, currentAligner),
    needsDelivery: !finished && runsOutOn <= addDays(today, warnDays),
    endsOn: addDays(o.alignerStartedOn, o.alignerTotal * o.alignerChangeDays),
  };
}

/** Etapas da barra de cada trabalho (cancelada fica de fora: só pelo pedido). */
export const stepStages: readonly ProstheticStage[] = ["impression", "sent", "try_in", "adjustment", "ready", "delivered"];
export const stepLabels: Record<ProstheticStage, string> = {
  impression: "Moldagem",
  sent: "Laboratório",
  try_in: "Prova",
  adjustment: "Ajuste",
  ready: "Pronta",
  delivered: "Entregue",
  canceled: "Cancelada",
};

export type JobTab = "active" | "ready" | "delivered";
export const jobTabLabels: Record<JobTab, string> = { active: "Em andamento", ready: "Prova ou entrega", delivered: "Entregues" };

/** Alinhadores entregues mas com placas ainda por entregar continuam em andamento. */
function alignerInUse(o: OrderTiming) {
  return o.kind === "aligner" && o.stage === "delivered" && o.alignersDelivered < (o.alignerTotal ?? 0);
}

export function jobTab(o: OrderTiming): JobTab {
  if (o.stage === "try_in" || o.stage === "ready") return "ready";
  if (o.stage === "delivered" && !alignerInUse(o)) return "delivered";
  return "active";
}

const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

function daysDiff(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export type JobTone = "late" | "soon" | "ready" | "today" | "neutral";

/** Situação de um trabalho em uma frase curta, com o tom da etiqueta. */
export function jobStatus(o: OrderTiming & { stageChangedOn: string }, today: string): { label: string; tone: JobTone } {
  const aligner = alignerStatus(o, today);
  if (aligner && o.stage === "delivered") {
    if (aligner.finished) return { label: "Todas as placas entregues", tone: "neutral" };
    if (aligner.needsDelivery) return { label: `Entregar placas até ${dm(aligner.runsOutOn)}`, tone: "today" };
    return { label: `Placa ${aligner.currentAligner} de ${o.alignerTotal}`, tone: "neutral" };
  }
  switch (o.stage) {
    case "impression":
      return { label: "Moldagem feita", tone: "neutral" };
    case "sent": {
      if (!o.expectedReturnOn) return { label: "No laboratório", tone: "neutral" };
      const late = daysDiff(o.expectedReturnOn, today);
      if (late > 0) return { label: `Atrasada ${late} ${late === 1 ? "dia" : "dias"}`, tone: "late" };
      if (late === 0) return { label: "Volta hoje", tone: "today" };
      return { label: `Volta em ${dm(o.expectedReturnOn)}`, tone: "soon" };
    }
    case "try_in":
      return { label: "Pronta para prova", tone: "ready" };
    case "adjustment":
      return { label: "Em ajuste", tone: "soon" };
    case "ready":
      return { label: "Pronta para entrega", tone: "ready" };
    case "delivered":
      return { label: `Entregue em ${dm(o.stageChangedOn)}`, tone: "neutral" };
    default:
      return { label: "Cancelada", tone: "neutral" };
  }
}

export type JobAction = "charge_lab" | "schedule_try_in" | "schedule_delivery" | "deliver_aligners" | "view";

/** O próximo passo que a recepção faz com o trabalho. */
export function jobAction(o: OrderTiming & { labPhone: string | null }, today: string): JobAction {
  if (isLabLate(o, today) && o.labPhone) return "charge_lab";
  if (o.stage === "try_in") return "schedule_try_in";
  if (o.stage === "ready") return "schedule_delivery";
  if (alignerStatus(o, today)?.needsDelivery) return "deliver_aligners";
  return "view";
}

export type LabStats = { labId: string; name: string; phone: string | null; atLab: number; avgDays: number | null; onTimePct: number | null; late: number };

type LabOrder = OrderTiming & { labId: string | null; labName: string | null; labPhone: string | null; sentOn: string | null; returnedOn: string | null };

/**
 * Por laboratório: trabalhos lá agora, prazo médio (envio → volta) e quanto
 * voltou no prazo. Trabalho atrasado ainda no laboratório conta como fora do prazo.
 */
export function labStats(orders: readonly LabOrder[], today: string): LabStats[] {
  const byLab = new Map<string, LabStats & { days: number[]; onTime: number; judged: number }>();
  for (const o of orders) {
    if (!o.labId || o.stage === "canceled") continue;
    const s = byLab.get(o.labId) ?? { labId: o.labId, name: o.labName ?? "Laboratório", phone: o.labPhone, atLab: 0, avgDays: null, onTimePct: null, late: 0, days: [], onTime: 0, judged: 0 };
    if (o.stage === "sent") s.atLab++;
    if (isLabLate(o, today)) {
      s.late++;
      s.judged++;
    } else if (o.returnedOn && o.expectedReturnOn) {
      s.judged++;
      if (o.returnedOn <= o.expectedReturnOn) s.onTime++;
    }
    if (o.sentOn && o.returnedOn) s.days.push(Math.max(0, daysDiff(o.sentOn, o.returnedOn)));
    byLab.set(o.labId, s);
  }
  return [...byLab.values()]
    .map(({ days, onTime, judged, ...s }) => ({
      ...s,
      avgDays: days.length ? Math.round(days.reduce((a, b) => a + b, 0) / days.length) : null,
      onTimePct: judged ? Math.round((onTime / judged) * 100) : null,
    }))
    .sort((a, b) => b.atLab - a.atLab || a.name.localeCompare(b.name, "pt-BR"));
}

/** Prazo médio geral (envio → volta), em dias. */
export function averageTurnaround(orders: readonly LabOrder[]): number | null {
  const days = orders.filter((o) => o.sentOn && o.returnedOn).map((o) => Math.max(0, daysDiff(o.sentOn!, o.returnedOn!)));
  return days.length ? Math.round(days.reduce((a, b) => a + b, 0) / days.length) : null;
}

/** Mensagem para o laboratório sobre um trabalho. */
export function labMessage(o: { patientName: string; workType: string; teeth: number[]; shade: string | null; expectedReturnOn: string | null }, late: boolean) {
  const piece = `${o.workType}${o.teeth.length ? `, dentes ${o.teeth.join(", ")}` : ""}${o.shade ? `, cor ${o.shade}` : ""}`;
  if (late && o.expectedReturnOn) return `Olá! O trabalho de ${o.patientName} (${piece}) estava previsto para ${dm(o.expectedReturnOn)}. Tem previsão de entrega?`;
  return `Olá! Sobre o trabalho de ${o.patientName}: ${piece}.`;
}
