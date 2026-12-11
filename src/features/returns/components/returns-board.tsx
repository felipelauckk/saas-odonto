"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { CalendarCheck, MoreHorizontal } from "lucide-react";
import { cn } from "cn";

import { FormMessage } from "@/components/forms/form-message";
import { SimpleSelect } from "@/components/forms/simple-select";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { setReturnStatus } from "@/features/agenda/actions";
import { avatarTint, initials } from "@/lib/initials";

import { remindReturns } from "../actions";
import { bucketLabels, dueLabel, intervalLabel, lastContactLabel, type ReturnBucket } from "../logic";
import type { ReturnRow } from "../queries";

const BUCKETS: ReturnBucket[] = ["overdue", "month", "next"];

type Feedback = { status: "idle" | "success" | "error"; message?: string };

/** "14/03" a partir de AAAA-MM-DD. */
function dayMonth(date: string) {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

/** Nome do tipo do retorno: o procedimento, ou o motivo escrito na consulta. */
function typeName(r: ReturnRow) {
  return r.procedureName ?? r.reason;
}

export function ReturnsBoard({ rows, today, canSend }: { rows: ReturnRow[]; today: string; canSend: boolean }) {
  const counts = useMemo(() => Object.fromEntries(BUCKETS.map((b) => [b, rows.filter((r) => r.bucket === b).length])) as Record<ReturnBucket, number>, [rows]);
  const [bucket, setBucket] = useState<ReturnBucket>(() => BUCKETS.find((b) => counts[b] > 0) ?? "overdue");
  const [type, setType] = useState("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<Feedback>({ status: "idle" });
  const [pending, startTransition] = useTransition();

  const types = useMemo(() => [...new Set(rows.map(typeName))].sort((a, b) => a.localeCompare(b, "pt-BR")), [rows]);
  const visible = rows.filter((r) => r.bucket === bucket && (type === "all" || typeName(r) === type));
  const sendable = visible.filter((r) => r.hasPhone);
  const allChecked = sendable.length > 0 && sendable.every((r) => selected.includes(r.id));

  function changeBucket(b: ReturnBucket) {
    setBucket(b);
    setSelected([]);
  }

  function remind(ids: string[]) {
    setFeedback({ status: "idle" });
    startTransition(async () => {
      const res = await remindReturns(ids);
      setFeedback(res.error ? { status: "error", message: res.error } : { status: "success", message: res.message });
      if (!res.error) setSelected([]);
    });
  }

  function dismiss(id: string) {
    setFeedback({ status: "idle" });
    startTransition(async () => {
      const res = await setReturnStatus(id, "dismissed");
      setFeedback(res.error ? { status: "error", message: res.error } : { status: "success", message: "Retorno dispensado." });
    });
  }

  return (
    <section aria-label="Lista de retornos" className="min-w-0 rounded-card bg-card shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div role="tablist" aria-label="Situação do retorno" className="inline-flex max-w-full overflow-x-auto rounded-lg bg-muted p-1">
          {BUCKETS.map((b) => {
            const on = b === bucket;
            return (
              <button
                key={b}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => changeBucket(b)}
                className={cn(
                  "inline-flex h-9 shrink-0 items-center gap-2 rounded-md px-3.5 text-[0.8125rem] font-bold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11",
                  on ? "bg-foreground text-background shadow-segment" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {bucketLabels[b]}
                <span className={cn("text-xs tabular-nums", on ? "text-background/70" : "text-subtle-foreground")}>{counts[b]}</span>
              </button>
            );
          })}
        </div>
        {types.length > 1 ? (
          <SimpleSelect
            id="returns-type"
            aria-label="Tipo de retorno"
            value={type}
            onChange={setType}
            options={[{ value: "all", label: "Tipo: todos" }, ...types.map((t) => ({ value: t, label: t }))]}
            className="w-full sm:w-52 data-[size=default]:h-10 pointer-coarse:data-[size=default]:h-11"
          />
        ) : null}
      </div>

      {feedback.status !== "idle" ? (
        <div className="px-4 pb-3 sm:px-5">
          <FormMessage state={{ status: feedback.status, message: feedback.message ?? "" }} />
        </div>
      ) : null}

      {visible.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm sm:min-w-[44rem]">
            <thead>
              <tr className="border-y border-border-soft bg-muted/50 text-left">
                {canSend ? (
                  <th scope="col" className="w-12 py-2.5 pl-4 sm:pl-5">
                    <Checkbox
                      aria-label="Selecionar todos com WhatsApp"
                      checked={allChecked}
                      disabled={!sendable.length}
                      onCheckedChange={(v) => setSelected(v ? sendable.map((r) => r.id) : [])}
                    />
                  </th>
                ) : null}
                <th scope="col" className={cn("type-label py-2.5 pr-3", !canSend && "pl-4 sm:pl-5")}>Paciente</th>
                <th scope="col" className="type-label hidden py-2.5 pr-3 sm:table-cell">Retorno</th>
                <th scope="col" className="type-label hidden py-2.5 pr-3 sm:table-cell">Último contato</th>
                <th scope="col" className="py-2.5 pr-4 sm:pr-5">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-soft">
              {visible.map((r) => {
                const checked = selected.includes(r.id);
                const interval = intervalLabel(r.returnMonths);
                const overdue = r.bucket === "overdue";
                return (
                  <tr key={r.id} className={cn("transition-colors", checked && "bg-accent/40")}>
                    {canSend ? (
                      <td className="py-3 pl-4 sm:pl-5">
                        <Checkbox
                          aria-label={`Selecionar ${r.patientName}`}
                          checked={checked}
                          disabled={!r.hasPhone}
                          onCheckedChange={(v) => setSelected((s) => (v ? [...s, r.id] : s.filter((x) => x !== r.id)))}
                        />
                      </td>
                    ) : null}
                    <td className={cn("py-3 pr-3", !canSend && "pl-4 sm:pl-5")}>
                      <div className="flex items-center gap-3">
                        <span aria-hidden className={cn("flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold", avatarTint(r.patientId))}>
                          {initials(r.patientName)}
                        </span>
                        <span className="flex min-w-0 flex-col">
                          <Link href={`/pacientes/${r.patientId}`} className="truncate font-bold hover:underline">
                            {r.patientName}
                          </Link>
                          <span className="truncate text-xs text-muted-foreground">
                            {typeName(r)}
                            {r.lastVisit ? ` · ${dayMonth(r.lastVisit)}` : ""}
                          </span>
                          {/* No celular, retorno e contato ficam embaixo do nome (as colunas somem). */}
                          <span className={cn("text-xs font-bold sm:hidden", overdue ? "text-destructive" : "text-warning")}>{dueLabel(r.dueDate, today)}</span>
                          <span className="text-xs text-subtle-foreground sm:hidden">{r.hasPhone ? lastContactLabel(r.notifiedOn, today) : "Sem WhatsApp no cadastro"}</span>
                        </span>
                      </div>
                    </td>
                    <td className="hidden py-3 pr-3 sm:table-cell">
                      <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-bold", avatarTint(typeName(r)))}>
                        {typeName(r)}
                        {interval ? ` · ${interval}` : ""}
                      </span>
                      <p className={cn("mt-1 text-[0.8125rem] font-bold", overdue ? "text-destructive" : "text-warning")}>{dueLabel(r.dueDate, today)}</p>
                    </td>
                    <td className="hidden py-3 pr-3 sm:table-cell">
                      <span className="inline-flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
                        <span aria-hidden className={cn("size-2 shrink-0 rounded-full", r.notifiedOn ? "bg-warning-strong" : "bg-subtle-foreground")} />
                        {r.hasPhone ? lastContactLabel(r.notifiedOn, today) : "Sem WhatsApp no cadastro"}
                      </span>
                    </td>
                    <td className="py-3 pr-4 sm:pr-5">
                      <div className="flex items-center justify-end gap-1.5">
                        {canSend && r.hasPhone ? (
                          <Button variant="outline" size="sm" disabled={pending} onClick={() => remind([r.id])} aria-label={`Lembrar ${r.patientName}`}>
                            Lembrar
                          </Button>
                        ) : null}
                        <DropdownMenu>
                          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Mais ações para ${r.patientName}`} />}>
                            <MoreHorizontal aria-hidden />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="min-w-44">
                            <DropdownMenuItem render={<Link href={`/agenda?paciente=${r.patientId}`} />}>Agendar consulta</DropdownMenuItem>
                            <DropdownMenuItem render={<Link href={`/pacientes/${r.patientId}`} />}>Abrir ficha</DropdownMenuItem>
                            <DropdownMenuItem disabled={pending} onClick={() => dismiss(r.id)}>
                              Dispensar retorno
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 border-t border-border-soft px-6 py-14 text-center">
          <span className="flex size-11 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <CalendarCheck className="size-5" aria-hidden />
          </span>
          <p className="font-bold">Nenhum retorno aqui</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            {rows.length ? "Troque a aba ou o tipo para ver os outros." : "Ao concluir uma consulta, defina o retorno (ex.: limpeza em 6 meses)."}
          </p>
        </div>
      )}

      {canSend && selected.length ? (
        <div className="sticky bottom-3 z-10 m-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-foreground px-4 py-3 text-background shadow-card sm:m-4">
          <p className="text-sm font-bold">
            {selected.length === 1 ? "1 paciente selecionado" : `${selected.length} pacientes selecionados`}
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="border-background/25 bg-transparent text-background hover:bg-background/10" onClick={() => setSelected([])}>
              Limpar
            </Button>
            <Button size="sm" disabled={pending} onClick={() => remind(selected)}>
              {selected.length === 1 ? "Lembrar pelo WhatsApp" : `Lembrar os ${selected.length} pelo WhatsApp`}
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
