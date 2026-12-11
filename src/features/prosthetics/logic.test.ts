import { describe, expect, it } from "vitest";

import { alignerStatus, averageTurnaround, isLabLate, jobAction, jobStatus, jobTab, labStats, waitingLab, type OrderTiming } from "./logic";

const base: OrderTiming = { kind: "prosthesis", stage: "sent", expectedReturnOn: "2026-11-10", alignerTotal: null, alignerChangeDays: null, alignersDelivered: 0, alignerStartedOn: null };

describe("próteses: prazos", () => {
  it("atraso do laboratório só quando está no laboratório", () => {
    expect(isLabLate(base, "2026-11-15")).toBe(true);
    expect(isLabLate(base, "2026-11-10")).toBe(false);
    expect(isLabLate({ ...base, stage: "try_in" }, "2026-11-15")).toBe(false);
    expect(waitingLab(base)).toBe(true);
    expect(waitingLab({ ...base, stage: "ready" })).toBe(false);
  });

  it("alinhadores: até quando duram as placas e quando avisar", () => {
    const aligner: OrderTiming = { ...base, kind: "aligner", stage: "delivered", alignerTotal: 20, alignerChangeDays: 14, alignersDelivered: 4, alignerStartedOn: "2026-10-01" };
    const s = alignerStatus(aligner, "2026-11-15")!;
    expect(s.runsOutOn).toBe("2026-11-26"); // 4 placas × 14 dias
    expect(s.needsDelivery).toBe(true);
    expect(s.currentAligner).toBe(4);
    expect(alignerStatus({ ...aligner, alignersDelivered: 8 }, "2026-11-15")!.needsDelivery).toBe(false);
    expect(alignerStatus({ ...aligner, alignersDelivered: 20 }, "2027-06-01")!.finished).toBe(true);
    expect(alignerStatus(base, "2026-11-15")).toBeNull();
  });
});

describe("próteses: lista", () => {
  const job = { ...base, stageChangedOn: "2026-11-01", labPhone: "51999990000" };

  it("situação, aba e ação de cada trabalho", () => {
    expect(jobStatus(job, "2026-11-13")).toEqual({ label: "Atrasada 3 dias", tone: "late" });
    expect(jobStatus(job, "2026-11-10")).toEqual({ label: "Volta hoje", tone: "today" });
    expect(jobStatus(job, "2026-11-05")).toEqual({ label: "Volta em 10/11", tone: "soon" });
    expect(jobAction(job, "2026-11-13")).toBe("charge_lab");
    expect(jobAction({ ...job, labPhone: null }, "2026-11-13")).toBe("view");
    expect(jobAction({ ...job, stage: "try_in" }, "2026-11-13")).toBe("schedule_try_in");
    expect(jobAction({ ...job, stage: "ready" }, "2026-11-13")).toBe("schedule_delivery");
    expect(jobTab(job)).toBe("active");
    expect(jobTab({ ...job, stage: "try_in" })).toBe("ready");
    expect(jobTab({ ...job, stage: "delivered" })).toBe("delivered");
    const aligner = { ...job, kind: "aligner" as const, stage: "delivered" as const, alignerTotal: 20, alignerChangeDays: 14, alignersDelivered: 4, alignerStartedOn: "2026-10-01" };
    expect(jobTab(aligner)).toBe("active");
    expect(jobStatus(aligner, "2026-11-15").label).toBe("Entregar placas até 26/11");
    expect(jobAction(aligner, "2026-11-15")).toBe("deliver_aligners");
  });

  it("laboratórios: prazo médio e entregas no prazo", () => {
    const lab = { labId: "a", labName: "Lab A", labPhone: null };
    const orders = [
      { ...base, ...lab, stage: "delivered" as const, sentOn: "2026-10-01", expectedReturnOn: "2026-10-08", returnedOn: "2026-10-07" },
      { ...base, ...lab, stage: "delivered" as const, sentOn: "2026-10-01", expectedReturnOn: "2026-10-08", returnedOn: "2026-10-11" },
      { ...base, ...lab, stage: "sent" as const, sentOn: "2026-11-01", expectedReturnOn: "2026-11-10", returnedOn: null },
    ];
    const [s] = labStats(orders, "2026-11-12");
    expect(s).toMatchObject({ name: "Lab A", atLab: 1, late: 1, avgDays: 8, onTimePct: 33 });
    expect(averageTurnaround(orders)).toBe(8);
  });
});
