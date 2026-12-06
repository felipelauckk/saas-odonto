import { describe, expect, it } from "vitest";

import { timeToMinutes, zonedToUtc } from "@/lib/timezone";

import { freeLabel, freeMinutesByDay, weekDays, type WeekSchedule } from "./free-slots";

const m = timeToMinutes;
const at = (date: string, time: string) => zonedToUtc(date, time).toISOString();
// Semana de 07/12/2026 (segunda) a 12/12 (sábado).
const MON = "2026-12-07";
const TUE = "2026-12-08";
const WED = "2026-12-09";
// Segunda e terça das 08:00 às 12:00 (4h); quarta sem expediente.
const schedules: WeekSchedule[] = [
  { weekday: 1, startMin: m("08:00"), endMin: m("12:00") },
  { weekday: 2, startMin: m("08:00"), endMin: m("12:00") },
];
const before = { date: "2026-12-01", minutes: 0 };
const byDate = (list: ReturnType<typeof freeMinutesByDay>) => Object.fromEntries(list.map((d) => [d.date, d]));

describe("agenda: horas livres da semana", () => {
  it("segunda a sábado; domingo só com expediente no domingo", () => {
    expect(weekDays(WED, schedules)).toEqual([MON, TUE, WED, "2026-12-10", "2026-12-11", "2026-12-12"]);
    expect(weekDays("2026-12-13", [...schedules, { weekday: 0, startMin: 480, endMin: 600 }]).at(-1)).toBe("2026-12-13");
  });

  it("sem expediente e dia lotado", () => {
    const days = byDate(
      freeMinutesByDay({
        days: [MON, TUE, WED],
        schedules,
        busy: [{ startsAt: at(MON, "08:00"), endsAt: at(MON, "12:00"), status: "scheduled" }],
        now: before,
      }),
    );
    expect(days[MON]).toEqual({ date: MON, state: "open", freeMin: 0 });
    expect(days[TUE]).toEqual({ date: TUE, state: "open", freeMin: 240 });
    expect(days[WED]).toEqual({ date: WED, state: "off", freeMin: 0 });
  });

  it("bloqueio ocupa; evento, cancelada e falta não ocupam", () => {
    const [mon] = freeMinutesByDay({
      days: [MON],
      schedules,
      busy: [
        { startsAt: at(MON, "08:00"), endsAt: at(MON, "09:00"), kind: "block" },
        { startsAt: at(MON, "09:00"), endsAt: at(MON, "10:00"), kind: "event" },
        { startsAt: at(MON, "10:00"), endsAt: at(MON, "10:30"), status: "canceled" },
        { startsAt: at(MON, "10:30"), endsAt: at(MON, "11:00"), status: "no_show" },
        { startsAt: at(MON, "11:00"), endsAt: at(MON, "11:20"), status: "confirmed" },
      ],
      now: before,
    });
    // 4h − 1h do bloqueio − 30 min (11:00–11:20 ocupa os quartos 11:00 e 11:15).
    expect(mon?.freeMin).toBe(150);
  });

  it("hoje sem o que já passou; dia anterior a hoje fica como passado", () => {
    const days = byDate(freeMinutesByDay({ days: [MON, TUE], schedules, busy: [], now: { date: TUE, minutes: m("10:05") } }));
    expect(days[MON]?.state).toBe("past");
    // 10:15, 10:30, 10:45, 11:00, 11:15, 11:30, 11:45.
    expect(days[TUE]?.freeMin).toBe(105);
  });

  it("texto do tempo livre", () => {
    expect(freeLabel(330)).toBe("5h30 livres");
    expect(freeLabel(60)).toBe("1h livre");
    expect(freeLabel(90)).toBe("1h30 livre");
    expect(freeLabel(120)).toBe("2h livres");
    expect(freeLabel(45)).toBe("45 min livres");
    expect(freeLabel(0)).toBe("lotado");
  });
});
