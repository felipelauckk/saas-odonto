"use client";

import { Fragment, useRef, useState, useTransition } from "react";
import { cn } from "cn";

import { FormMessage } from "@/components/forms/form-message";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { saveMessageTemplate } from "@/features/messaging/actions";

import { ruleLabel } from "../logic";

type Template = { id: string; body: string; active: boolean };
type Feedback = { status: "idle" | "success" | "error"; message?: string };

/** Botões que inserem as partes que mudam para cada paciente. */
const VARIABLES = [
  { key: "paciente", label: "nome" },
  { key: "tempo", label: "tempo desde a visita" },
  { key: "procedimento", label: "procedimento" },
  { key: "profissional", label: "dentista" },
  { key: "clinica", label: "clínica" },
] as const;

/** Texto do modelo com as variáveis trocadas por um exemplo, marcadas para a prévia. */
function Preview({ body, sample }: { body: string; sample: Record<string, string> }) {
  const parts = body.split(/(\{\{\s*\w+\s*\}\})/g);
  return (
    <>
      {parts.map((p, i) => {
        const m = /^\{\{\s*(\w+)\s*\}\}$/.exec(p);
        if (!m) return <Fragment key={i}>{p}</Fragment>;
        return (
          <mark key={i} className="rounded bg-card/80 px-1 font-bold text-foreground">
            {sample[m[1]!] ?? m[1]}
          </mark>
        );
      })}
    </>
  );
}

export function ReminderPanel({
  template,
  canEdit,
  rules,
  sample,
}: {
  template: Template | null;
  canEdit: boolean;
  rules: { id: string; name: string; months: number }[];
  sample: Record<string, string>;
}) {
  const [body, setBody] = useState(template?.body ?? "");
  const [active, setActive] = useState(template?.active ?? false);
  const [feedback, setFeedback] = useState<Feedback>({ status: "idle" });
  const [pending, startTransition] = useTransition();
  const dirty = template !== null && body !== template.body;

  function save(next: { body: string; active: boolean }, done: string) {
    if (!template) return;
    setFeedback({ status: "idle" });
    startTransition(async () => {
      const res = await saveMessageTemplate({ id: template.id, ...next });
      setFeedback(res.error ? { status: "error", message: res.error } : { status: "success", message: done });
      if (res.error) setActive(template.active);
    });
  }

  // Onde o cursor estava na caixa de texto: o botão insere ali, sem devolver o foco (no celular isso reabriria o teclado).
  const caret = useRef<{ start: number; end: number } | null>(null);
  function remember(el: HTMLTextAreaElement) {
    caret.current = { start: el.selectionStart, end: el.selectionEnd };
  }

  function insert(key: string) {
    const token = `{{${key}}}`;
    const { start, end } = caret.current ?? { start: body.length, end: body.length };
    setBody(body.slice(0, start) + token + body.slice(end));
    caret.current = { start: start + token.length, end: start + token.length };
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <section aria-labelledby="returns-message" className="rounded-card bg-card p-5 shadow-card">
        <h2 id="returns-message" className="type-title">
          Mensagem do lembrete
        </h2>
        {template ? (
          <>
            <div className="mt-4 rounded-2xl bg-muted p-3">
              <p className="ml-auto max-w-[92%] rounded-xl rounded-tr-sm bg-tint-mint px-3.5 py-2.5 text-[0.875rem] leading-relaxed whitespace-pre-line text-foreground">
                <Preview body={body || "Escreva a mensagem abaixo."} sample={sample} />
              </p>
            </div>
            {canEdit ? (
              <>
                <label htmlFor="returns-template" className="sr-only">
                  Texto do lembrete de retorno
                </label>
                <textarea
                  id="returns-template"
                  value={body}
                  onChange={(e) => {
                    setBody(e.target.value);
                    remember(e.target);
                  }}
                  onSelect={(e) => remember(e.currentTarget)}
                  rows={4}
                  className="mt-3 w-full rounded-lg border border-transparent bg-muted px-3 py-2.5 text-sm outline-none focus-visible:border-primary focus-visible:bg-card focus-visible:ring-4 focus-visible:ring-accent"
                />
                <p className="mt-2 text-xs text-subtle-foreground">As partes marcadas mudam para cada paciente.</p>
                <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Inserir na mensagem">
                  {VARIABLES.map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => insert(v.key)}
                      className="inline-flex h-8 items-center rounded-full border border-dashed border-input px-2.5 text-xs font-semibold text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11"
                    >
                      + {v.label}
                    </button>
                  ))}
                </div>
                {dirty ? (
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" disabled={pending || body.trim().length < 5} onClick={() => save({ body, active }, "Mensagem salva.")}>
                      Salvar mensagem
                    </Button>
                    <Button size="sm" variant="ghost" disabled={pending} onClick={() => setBody(template.body)}>
                      Desfazer
                    </Button>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="mt-3 text-xs text-subtle-foreground">Só a gestão da clínica muda este texto.</p>
            )}
          </>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">A clínica ainda não tem mensagem de retorno.</p>
        )}
      </section>

      <section aria-labelledby="returns-auto" className="rounded-card bg-card p-5 shadow-card">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="returns-auto" className="type-title">
              Lembrete automático
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Todo dia de manhã, para quem venceu e ainda não foi lembrado.</p>
          </div>
          {template ? (
            <Switch
              aria-label="Lembrete automático"
              checked={active}
              disabled={!canEdit || pending}
              onCheckedChange={(v) => {
                setActive(v);
                save({ body: template.body, active: v }, v ? "Lembrete automático ligado." : "Lembrete automático desligado.");
              }}
            />
          ) : null}
        </div>
        {rules.length ? (
          <ul className="mt-4 flex flex-col gap-2" aria-label="Regras de retorno">
            {rules.map((r) => (
              <li key={r.id} className={cn("flex items-center justify-between gap-3 rounded-lg bg-muted px-3.5 py-2.5 text-sm", !active && "opacity-60")}>
                <span className="truncate font-semibold">{r.name}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{ruleLabel(r.months)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">Nenhum procedimento com retorno definido.</p>
        )}
      </section>

      {feedback.status !== "idle" ? <FormMessage state={{ status: feedback.status, message: feedback.message ?? "" }} /> : null}
    </div>
  );
}
