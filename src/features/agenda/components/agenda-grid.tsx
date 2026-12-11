"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "cn";

import { minutesToTime, utcToZoned } from "@/lib/timezone";

import { FREEING_STATUSES, HOUR_HEIGHT, SNAP_MINUTES, statusLabels } from "../labels";
import { computeLanes, minutesFromOffset } from "../layout";
import { APPOINTMENT_STATUS_STYLE, BLOCK_STYLE } from "../status-style";
import type { AgendaAppointment, AgendaBlock } from "../queries";

export type GridColumn = {
  key: string;
  label: string;
  sublabel?: string;
  /** Cor do profissional (forte e suave) para o avatar. */
  color?: { value: string; soft: string; ink?: string };
  initials?: string;
  /** Ocupação do expediente (0–1); nulo sem expediente. */
  occupancy?: number | null;
  date: string;
  /** Profissional da coluna (null na visão por cadeira). */
  professionalId: string | null;
  /** Cadeira da coluna (undefined = visão por profissional; null = "sem cadeira"). */
  chairId?: string | null;
  isToday: boolean;
  appointments: AgendaAppointment[];
  blocks: AgendaBlock[];
  /** Períodos de expediente (minutos do dia); fora deles a grade fica apagada. */
  working: { startMin: number; endMin: number }[] | null;
};

export type MoveTarget = { appointment: AgendaAppointment; column: GridColumn; startMin: number };

type Props = {
  columns: GridColumn[];
  range: { startMin: number; endMin: number };
  colorFor: (professionalId: string) => { value: string; soft: string };
  tagColors?: Map<string, string>;
  onSlotClick: (column: GridColumn, startMin: number) => void;
  /** O retângulo do cartão clicado posiciona os detalhes ao lado dele. */
  onAppointmentClick: (appointment: AgendaAppointment, rect?: DOMRect) => void;
  onBlockClick: (block: AgendaBlock) => void;
  onMove: (target: MoveTarget) => Promise<boolean>;
};

const px = (minutes: number) => (minutes / 60) * HOUR_HEIGHT;


/** Texto do estado no cartão (sempre escrito: a cor nunca é o único sinal). */
const CARD_STATUS: Record<AgendaAppointment["status"], string> = {
  scheduled: "Não confirmada",
  confirmed: "Confirmada",
  arrived: "Na espera",
  in_progress: "Em atendimento",
  done: "Atendida",
  no_show: "Faltou",
  canceled: "Desmarcada",
};

/**
 * Aparência do cartão pelo mapa único de situação (Redesign 3.0). A barra fina
 * à esquerda é a cor do profissional (identidade, nunca situação).
 */
function cardLook(status: AgendaAppointment["status"], color: { value: string; soft: string }) {
  const look = APPOINTMENT_STATUS_STYLE[status];
  return { className: cn("border-l-[3px]", look.block), style: { borderLeftColor: color.value }, sub: look.ink };
}

/** Faixas fora do expediente dentro da grade. */
function outside(working: { startMin: number; endMin: number }[], range: { startMin: number; endMin: number }) {
  const sorted = [...working].sort((a, b) => a.startMin - b.startMin);
  const out: { startMin: number; endMin: number }[] = [];
  let cursor = range.startMin;
  for (const w of sorted) {
    if (w.startMin > cursor) out.push({ startMin: cursor, endMin: Math.min(w.startMin, range.endMin) });
    cursor = Math.max(cursor, w.endMin);
  }
  if (cursor < range.endMin) out.push({ startMin: cursor, endMin: range.endMin });
  return out.filter((r) => r.endMin > r.startMin);
}

/** Até onde a coluna já passou (minutos): dia passado inteiro; hoje até agora. */
function pastUntil(col: { date: string; isToday: boolean }, now: number | null, range: { startMin: number; endMin: number }) {
  if (now === null) return range.startMin;
  const today = utcToZoned(new Date()).date;
  if (col.date < today) return range.endMin;
  if (col.isToday) return Math.min(Math.max(now, range.startMin), range.endMin);
  return range.startMin;
}

function nowInSaoPaulo() {
  return utcToZoned(new Date()).minutes;
}

type Drag = {
  appointment: AgendaAppointment;
  pointerId: number;
  originX: number;
  originY: number;
  /** Distância entre o topo do cartão e o ponteiro, em minutos. */
  grabOffsetMin: number;
  moved: boolean;
  colIndex: number;
  startMin: number;
};

export function AgendaGrid({ columns, range, colorFor, tagColors, onSlotClick, onAppointmentClick, onBlockClick, onMove }: Props) {
  const gridRef = useRef<HTMLDivElement>(null);
  // Depois de arrastar, o navegador ainda dispara um clique: ele é ignorado.
  const suppressClick = useRef(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [pendingMove, setPendingMove] = useState<{ id: string; colIndex: number; startMin: number } | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const height = px(range.endMin - range.startMin);

  // Hora atual só no navegador (evita diferença entre servidor e cliente).
  useEffect(() => {
    const tick = () => setNow(nowInSaoPaulo());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  // Dados novos chegaram: a posição otimista não é mais necessária.
  const [seenColumns, setSeenColumns] = useState(columns);
  if (seenColumns !== columns) {
    setSeenColumns(columns);
    setPendingMove(null);
  }

  // Horário escrito de 15 em 15 minutos (a hora cheia em destaque).
  const marks: number[] = [];
  for (let m = range.startMin; m < range.endMin; m += 15) marks.push(m);
  const slots: number[] = [];
  for (let m = range.startMin; m < range.endMin; m += 30) slots.push(m);

  function locate(clientX: number, clientY: number, grabOffsetMin: number) {
    const elements = document.elementsFromPoint(clientX, clientY);
    const colEl = elements.find((el) => el instanceof HTMLElement && el.dataset.colIndex !== undefined) as
      | HTMLElement
      | undefined;
    if (!colEl) return null;
    const rect = colEl.getBoundingClientRect();
    const colIndex = Number(colEl.dataset.colIndex);
    const raw = minutesFromOffset(clientY - rect.top, HOUR_HEIGHT, range.startMin, SNAP_MINUTES) - grabOffsetMin;
    const startMin = Math.round(raw / SNAP_MINUTES) * SNAP_MINUTES;
    return { colIndex, startMin };
  }

  function onPointerDown(e: React.PointerEvent, appointment: AgendaAppointment, colIndex: number) {
    // No toque, arrastar atrapalharia a rolagem: remarcar fica no "Editar ou remarcar".
    if (e.pointerType === "touch" || e.button !== 0) return;
    if (FREEING_STATUSES.includes(appointment.status)) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const grabOffsetMin = Math.floor(((e.clientY - rect.top) / HOUR_HEIGHT) * 60 / SNAP_MINUTES) * SNAP_MINUTES;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({
      appointment,
      pointerId: e.pointerId,
      originX: e.clientX,
      originY: e.clientY,
      grabOffsetMin,
      moved: false,
      colIndex,
      startMin: appointment.startMin,
    });
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const moved = drag.moved || Math.hypot(e.clientX - drag.originX, e.clientY - drag.originY) > 5;
    if (!moved) return;
    const target = locate(e.clientX, e.clientY, drag.grabOffsetMin);
    const duration = drag.appointment.endMin - drag.appointment.startMin;
    setDrag({
      ...drag,
      moved: true,
      ...(target
        ? {
            colIndex: target.colIndex,
            startMin: Math.min(Math.max(target.startMin, 0), 24 * 60 - duration),
          }
        : {}),
    });
  }

  async function onPointerUp(e: React.PointerEvent) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const current = drag;
    setDrag(null);
    if (!current.moved) return; // o onClick abre os detalhes
    suppressClick.current = true;
    const column = columns[current.colIndex];
    const unchanged =
      column &&
      current.startMin === current.appointment.startMin &&
      column.date === current.appointment.date &&
      (column.professionalId === null || column.professionalId === current.appointment.professionalId) &&
      (column.chairId === undefined || column.chairId === current.appointment.chairId);
    if (!column || unchanged) return;

    setPendingMove({ id: current.appointment.id, colIndex: current.colIndex, startMin: current.startMin });
    const ok = await onMove({ appointment: current.appointment, column, startMin: current.startMin });
    if (!ok) setPendingMove(null);
  }

  return (
    // Sem rolagem própria: as colunas se ajustam à largura e a página rola inteira.
    <div className="overflow-x-clip rounded-card bg-card shadow-card">
      <div className="relative w-full" ref={gridRef}>
        {/* Cabeçalho */}
        <div className="sticky top-0 z-20 flex border-b bg-card">
          <div className="w-16 shrink-0 border-r border-border-soft bg-card" />
          {columns.map((col) => (
            <div
              key={col.key}
              className="relative flex min-w-0 flex-1 flex-col items-stretch gap-1 border-l border-border-soft px-2 pt-2 pb-2.5 text-center first:border-l-0"
            >
              {/* Cabeçalho baixo: nome e pacientes. A faixa de baixo tem a cor do dentista e enche conforme a ocupação. */}
              <div className="flex min-w-0 flex-col items-center">
                <p className={cn("max-w-full truncate text-[0.8125rem] font-bold first-letter:uppercase", col.isToday && !col.color && "text-primary")} title={col.label}>
                  {col.label}
                </p>
                {col.sublabel ? <p className="max-w-full truncate text-xs text-subtle-foreground">{col.sublabel}</p> : null}
                <p className="text-[0.6875rem] text-subtle-foreground tabular-nums">
                  Pacientes: {new Set(col.appointments.filter((x) => !FREEING_STATUSES.includes(x.status)).map((x) => x.id)).size}
                </p>
              </div>
              <span
                className="absolute inset-x-0 bottom-0 block h-[3px] overflow-hidden"
                style={{ backgroundColor: col.color?.soft ?? "var(--track)" }}
                role={col.occupancy !== null && col.occupancy !== undefined ? "img" : undefined}
                aria-label={col.occupancy !== null && col.occupancy !== undefined ? `Ocupação ${Math.round(col.occupancy * 100)}%` : undefined}
                aria-hidden={col.occupancy === null || col.occupancy === undefined ? true : undefined}
                title={col.occupancy !== null && col.occupancy !== undefined ? `Ocupação ${Math.round(col.occupancy * 100)}%` : undefined}
              >
                <span
                  className="block h-full"
                  style={{
                    backgroundColor: col.color?.value ?? "var(--primary)",
                    width: col.occupancy !== null && col.occupancy !== undefined ? `${Math.min(100, Math.round(col.occupancy * 100))}%` : "100%",
                  }}
                />
              </span>
              <div className="flex min-w-0 flex-col items-center">
                {/* Dia inteiro: faixa no topo da coluna */}
                {col.blocks.some((b) => b.allDay) ? (
                  <div className="flex flex-col gap-1 pt-0.5">
                    {col.blocks
                      .filter((b) => b.allDay)
                      .map((b) => (
                        <button
                          key={`${b.id}-${b.date}`}
                          type="button"
                          onClick={() => onBlockClick(b)}
                          aria-label={`${b.title}, dia inteiro, ${b.kind === "event" ? "lembrete" : "bloqueado"}`}
                          className={cn(
                            "truncate rounded-md px-2 py-0.5 text-left text-xs font-semibold pointer-coarse:min-h-8",
                            b.kind === "event"
                              ? "border border-dashed border-tint-lilac-foreground/60 bg-tint-lilac/60 text-tint-lilac-foreground"
                              : "border border-muted-foreground/25 bg-[repeating-linear-gradient(135deg,transparent,transparent_5px,var(--color-muted)_5px,var(--color-muted)_10px)] text-muted-foreground",
                          )}
                        >
                          {b.title} · dia inteiro
                        </button>
                      ))}
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </div>

        {/* Folga no topo: o primeiro horário também fica centralizado na sua linha. */}
        <div className="flex pt-3">
          {/* Horas */}
          <div className="relative w-16 shrink-0 border-r border-border-soft bg-card" style={{ height }}>
            {/* Cada horário centralizado na sua linha. */}
            {marks.map((m) => (
              <div
                key={m}
                className={cn(
                  "absolute right-3 text-xs leading-none tabular-nums",
                  "-translate-y-1/2",
                  m % 60 === 0 ? "font-semibold text-foreground" : "text-muted-foreground",
                )}
                style={{ top: px(m - range.startMin) }}
              >
                {minutesToTime(m)}
              </div>
            ))}
            {columns.some((c) => c.isToday) && now !== null && now >= range.startMin && now <= range.endMin ? (
              <span
                className="absolute left-1 z-[4] -translate-y-1/2 rounded-full bg-destructive-strong px-1.5 py-0.5 text-[0.6875rem] font-bold text-card tabular-nums"
                style={{ top: px(now - range.startMin) }}
              >
                <span className="sr-only">Agora, </span>
                {minutesToTime(now)}
              </span>
            ) : null}
          </div>

          {columns.map((col, colIndex) => {
            const lanes = computeLanes(col.appointments.filter((a) => !FREEING_STATUSES.includes(a.status)));
            return (
              <div
                key={col.key}
                data-col-index={colIndex}
                className="relative min-w-0 flex-1 border-l border-border-soft"
                style={{ height }}
              >
                {/* Fora do expediente: listras claras. */}
                {(col.working ?? []).length
                  ? outside(col.working!, range).map((r) => (
                      <div
                        key={`off${r.startMin}`}
                        aria-hidden
                        className="pointer-events-none absolute inset-x-0 bg-[repeating-linear-gradient(135deg,transparent,transparent_7px,color-mix(in_oklab,var(--color-muted),var(--color-border)_40%)_7px,color-mix(in_oklab,var(--color-muted),var(--color-border)_40%)_9px)]"
                        style={{ top: px(r.startMin - range.startMin), height: px(r.endMin - r.startMin) }}
                      />
                    ))
                  : null}
                {/* O que já passou: levemente sombreado. */}
                {pastUntil(col, now, range) > range.startMin ? (
                  <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-[1] bg-foreground/[0.03]" style={{ height: px(pastUntil(col, now, range) - range.startMin) }} />
                ) : null}

                {/* Linhas pontilhadas dos quartos de hora */}
                {marks
                  .filter((m) => m % 30 !== 0)
                  .map((m) => (
                    <div key={`q${m}`} aria-hidden className="pointer-events-none absolute inset-x-0 border-t border-border-soft/50" style={{ top: px(m - range.startMin) }} />
                  ))}

                {/* Linhas e horários livres clicáveis */}
                {slots.map((m) => (
                  <button
                    key={m}
                    type="button"
                    tabIndex={-1}
                    aria-label={`Marcar consulta ${col.label} às ${minutesToTime(m)}`}
                    onClick={() => onSlotClick(col, m)}
                    className={cn(
                      "absolute inset-x-0 border-t hover:bg-primary/8 focus-visible:bg-primary/10 focus-visible:outline-none",
                      m % 60 !== 0 ? "border-border-soft/70" : "border-track",
                    )}
                    style={{ top: px(m - range.startMin), height: px(30) }}
                  />
                ))}

                {/* Bloqueios e eventos com horário (dia inteiro fica no cabeçalho; o bloqueio ainda escurece o dia) */}
                {col.blocks.map((b) => {
                  const start = Math.max(b.startMin, range.startMin);
                  const end = Math.min(b.endMin, range.endMin);
                  if (end <= start) return null;
                  const style = { top: px(start - range.startMin), height: px(end - start) };
                  if (b.allDay) {
                    return b.kind === "block" ? (
                      <div
                        key={`${b.id}-${b.date}`}
                        aria-hidden
                        className="pointer-events-none absolute inset-x-0 z-[1] bg-[repeating-linear-gradient(135deg,transparent,transparent_6px,var(--color-muted)_6px,var(--color-muted)_12px)]"
                        style={style}
                      />
                    ) : null;
                  }
                  const time = `${minutesToTime(b.startMin)}–${minutesToTime(b.endMin === 1440 ? 1439 : b.endMin)}`;
                  return b.kind === "event" ? (
                    <button
                      key={`${b.id}-${b.date}`}
                      type="button"
                      onClick={() => onBlockClick(b)}
                      aria-label={`${b.title} · ${time}, lembrete`}
                      className="absolute right-1 left-1 z-[1] overflow-hidden rounded-md border border-dashed border-tint-lilac-foreground/60 bg-tint-lilac/40 px-2 py-0.5 text-left text-xs font-medium text-tint-lilac-foreground"
                      style={style}
                    >
                      {b.title} · {time}
                    </button>
                  ) : (
                    <button
                      key={`${b.id}-${b.date}`}
                      type="button"
                      onClick={() => onBlockClick(b)}
                      aria-label={`${b.title} · ${time}, bloqueado`}
                      className={cn("absolute right-1 left-1 z-[1] overflow-hidden rounded-lg px-2 py-1 text-left text-xs", BLOCK_STYLE)}
                      style={style}
                    >
                      <span className="rounded bg-card/90 px-1 font-semibold">
                        {b.title} · {time}
                      </span>
                    </button>
                  );
                })}

                {/* Consultas */}
                {col.appointments.map((a) => {
                  const isDragging = drag?.moved && drag.appointment.id === a.id;
                  const override = pendingMove?.id === a.id ? pendingMove : null;
                  if (override && override.colIndex !== colIndex) return null;
                  const startMin = override ? override.startMin : a.startMin;
                  const duration = a.endMin - a.startMin;
                  const freeing = FREEING_STATUSES.includes(a.status);
                  const lane = lanes.get(a.id) ?? { lane: 0, lanes: 1 };
                  const color = colorFor(a.professionalId);
                  const look = cardLook(a.status, color);
                  const top = px(Math.max(startMin, range.startMin) - range.startMin) + 1;
                  const cardHeight = Math.max(px(Math.min(startMin + duration, range.endMin) - Math.max(startMin, range.startMin)) - 2, 22);
                  const tags = a.tagIds.map((id) => tagColors?.get(id)).filter((c): c is string => Boolean(c));
                  return (
                    <button
                      key={`${a.id}-${a.date}`}
                      type="button"
                      onPointerDown={(e) => onPointerDown(e, a, colIndex)}
                      onPointerMove={onPointerMove}
                      onPointerUp={onPointerUp}
                      onPointerCancel={() => setDrag(null)}
                      onClick={(e) => {
                        if (suppressClick.current) {
                          suppressClick.current = false;
                          return;
                        }
                        onAppointmentClick(a, e.currentTarget.getBoundingClientRect());
                      }}
                      aria-label={`${a.patientName}, ${minutesToTime(a.startMin)} a ${minutesToTime(a.endMin)}, ${statusLabels[a.status]}${a.isFirstVisit ? ", primeira consulta" : ""}`}
                      className={cn(
                        "absolute z-[2] flex flex-col gap-0.5 overflow-hidden rounded-[0.625rem] px-2 py-1 text-left text-xs text-foreground outline-none transition-opacity focus-visible:ring-3 focus-visible:ring-ring/50",
                        look.className,
                        freeing && "z-[1]",
                        isDragging && "opacity-40",
                        !freeing && "cursor-grab active:cursor-grabbing",
                      )}
                      style={{
                        ...look.style,
                        top,
                        height: cardHeight,
                        left: freeing ? "55%" : `calc(${(lane.lane / lane.lanes) * 100}% + 3px)`,
                        width: freeing ? "calc(45% - 6px)" : `calc(${100 / lane.lanes}% - 6px)`,
                      }}
                    >
                      {cardHeight > 40 ? (
                        <span className={cn("flex items-center justify-between gap-1.5 text-[0.6875rem] font-semibold tabular-nums", look.sub)}>
                          <span className="truncate">
                            {minutesToTime(a.startMin)}–{minutesToTime(a.endMin)}
                          </span>
                          <span className="shrink-0">{CARD_STATUS[a.status]}</span>
                        </span>
                      ) : null}
                      <span className={cn("flex items-center gap-1 truncate text-[0.8125rem] font-semibold", freeing && "line-through")}>
                        <span className="truncate">{a.patientName}</span>
                        {tags.map((c, i) => (
                          <span key={i} className="size-2 shrink-0 rounded-full" style={{ backgroundColor: c }} aria-hidden />
                        ))}
                      </span>
                      {cardHeight > 62 && a.type ? <span className={cn("truncate", look.sub)}>{a.type}</span> : null}
                      {cardHeight > 80 && a.isFirstVisit ? (
                        <span className="mt-0.5 self-start rounded-full bg-accent px-1.5 text-[0.6875rem] font-semibold text-accent-foreground">Primeira vez</span>
                      ) : null}
                    </button>
                  );
                })}

                {/* Prévia ao arrastar */}
                {drag?.moved && drag.colIndex === colIndex ? (
                  <div
                    className="pointer-events-none absolute inset-x-1 z-10 rounded-md border-2 border-dashed border-primary bg-primary/10 px-2 py-1 text-xs font-medium text-primary"
                    style={{
                      top: px(drag.startMin - range.startMin),
                      height: px(drag.appointment.endMin - drag.appointment.startMin),
                    }}
                  >
                    {minutesToTime(drag.startMin)}
                  </div>
                ) : null}

                {/* Agora */}
                {col.isToday && now !== null && now >= range.startMin && now <= range.endMin ? (
                  <div className="pointer-events-none absolute inset-x-0 z-[3] border-t-2 border-destructive-strong" style={{ top: px(now - range.startMin) }}>
                    <span className="absolute -top-1.5 -left-1 size-2.5 rounded-full bg-destructive-strong" />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
