import { cn } from "cn";

import { statusLabels, type AppointmentStatus } from "../labels";
import { APPOINTMENT_STATUS_STYLE } from "../status-style";

/** Etiqueta da situação da consulta, pelo mapa único de cores. */
export function AppointmentStatusBadge({ status, className }: { status: AppointmentStatus; className?: string }) {
  return (
    <span
      data-slot="status-badge"
      className={cn("inline-flex h-6 w-fit shrink-0 items-center rounded-full px-2.5 text-xs font-semibold whitespace-nowrap", APPOINTMENT_STATUS_STYLE[status].badge, className)}
    >
      {statusLabels[status]}
    </span>
  );
}
