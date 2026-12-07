import Link from "next/link";

import { AppointmentStatusBadge } from "@/features/agenda/components/status-badge";
import type { AppointmentStatus } from "@/features/agenda/labels";
import { utcToZoned } from "@/lib/timezone";

import { BlockEmpty } from "./dashboard-card";

type Row = {
  id: string;
  starts_at: string;
  status: AppointmentStatus;
  type: string | null;
  patient_id: string;
  patients: { full_name: string } | null;
  professionals: { name: string } | null;
};

/** Sala de espera ao vivo no painel: blocos largos com horário, paciente, situação e a ficha. */
export function WaitingNow({ appointments }: { appointments: Row[] }) {
  if (!appointments.length) return <BlockEmpty>Ninguém na sala de espera agora.</BlockEmpty>;
  return (
    <ul className="flex flex-col gap-2">
      {appointments.map((a) => (
        <li key={a.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-muted px-4 py-3">
          <span className="w-12 shrink-0 text-sm font-bold tabular-nums">{utcToZoned(a.starts_at).time}</span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex flex-wrap items-center gap-2">
              <span className="truncate text-sm font-bold">{a.patients?.full_name}</span>
              <AppointmentStatusBadge status={a.status} />
            </span>
            <span className="truncate text-xs text-subtle-foreground">{[a.type, a.professionals?.name].filter(Boolean).join(" · ")}</span>
          </span>
          <Link
            href={`/pacientes/${a.patient_id}`}
            className="inline-flex h-9 items-center rounded-full bg-foreground px-3.5 text-[0.8125rem] font-bold text-background outline-none hover:bg-foreground/85 focus-visible:ring-3 focus-visible:ring-ring/40"
          >
            Abrir ficha
          </Link>
        </li>
      ))}
    </ul>
  );
}
