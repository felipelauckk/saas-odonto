import type { AppointmentStatus } from "./labels";

/**
 * Situação da consulta → cores (Redesign 3.0, um mapa só). Usado na agenda, nas
 * etiquetas e nas listas. A cor do dentista nunca indica situação.
 */
export const APPOINTMENT_STATUS_STYLE: Record<AppointmentStatus, { badge: string; block: string; ink: string }> = {
  done: { badge: "bg-muted text-muted-foreground", block: "bg-muted", ink: "text-muted-foreground" },
  in_progress: { badge: "bg-info-soft text-info-foreground", block: "bg-info-soft ring-2 ring-info ring-inset", ink: "text-info-foreground" },
  arrived: { badge: "bg-tint-lilac text-tint-lilac-foreground", block: "bg-tint-lilac", ink: "text-tint-lilac-foreground" },
  confirmed: { badge: "bg-accent text-accent-foreground", block: "bg-accent", ink: "text-accent-foreground" },
  scheduled: {
    badge: "bg-warning-soft text-warning ring-1 ring-warning-strong ring-inset",
    block: "border border-dashed border-warning-strong bg-warning-soft",
    ink: "text-warning",
  },
  no_show: { badge: "bg-destructive-soft text-destructive", block: "bg-destructive-soft", ink: "text-destructive" },
  canceled: { badge: "bg-muted text-muted-foreground line-through", block: "bg-muted", ink: "text-muted-foreground" },
};

/** Bloqueio (almoço, curso): listras e contorno tracejado. */
export const BLOCK_STYLE =
  "border border-dashed border-input bg-[repeating-linear-gradient(135deg,var(--color-muted),var(--color-muted)_6px,var(--color-card)_6px,var(--color-card)_12px)] text-muted-foreground";
