"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MessageCircle, Sparkles, Trash2, X } from "lucide-react";
import { cn } from "cn";

import { FormMessage } from "@/components/forms/form-message";
import { SimpleSelect } from "@/components/forms/simple-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatIsoDate, todayIso } from "@/lib/dates";
import { formatPhone } from "@/lib/documents";
import { formatCurrency } from "@/lib/format";
import { toWhatsAppNumber } from "@/lib/messaging/render";
import { centsToInput, parseBRLToCents } from "@/lib/money";

import { ARCHES, conditionLabels, faceLabel, type Face, type ToothCondition } from "@/features/clinical/odontogram";
import { PatientPicker } from "@/features/agenda/components/patient-picker";
import type { PatientOption } from "@/features/agenda/actions";
import { VoiceDictation } from "@/features/ai/components/voice-dictation";

import { savePlan } from "../actions";
import { addDaysIso, planWhatsAppText, uncoveredSuggestions, VALIDITY_DAYS } from "../builder-logic";
import { ProcedureSearch, type SearchProcedure } from "./procedure-search";

type Procedure = SearchProcedure;
type Item = { key: string; procedureId: string | null; description: string; tooth: number | null; faces: Face[]; priceCents: number; sessions?: number };
export type Suggestion = { tooth: number; faces: Face[]; condition: ToothCondition };

type Props = {
  planId?: string;
  title: string;
  /** Para onde o X volta (lista, ficha ou o próprio orçamento). */
  backHref: string;
  clinicName: string;
  patient: PatientOption | null;
  professionalId: string;
  professionals: { id: string; name: string }[];
  procedures: Procedure[];
  suggestions: Suggestion[];
  initialItems: Omit<Item, "key">[];
  initialNotes: string;
  initialValidUntil: string | null;
  initialDiscountCents: number;
};

const ALL_TEETH = Object.values(ARCHES).flat().sort((a, b) => a - b);
const FACE_ORDER: Face[] = ["M", "O", "D", "V", "L"];
let counter = 0;
const key = () => `i${++counter}`;

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? `${parts[0]![0]}${parts.at(-1)![0]}` : name.slice(0, 2)).toUpperCase();
}

/**
 * Novo (ou editar) orçamento como uma janela: à esquerda paciente, dentista,
 * procedimentos, validade e observação; à direita subtotal, desconto, total e
 * os botões de salvar (com ou sem abrir o WhatsApp do paciente).
 */
export function PlanBuilder(props: Props) {
  const router = useRouter();
  const searchRef = useRef<HTMLInputElement>(null);
  const [patient, setPatient] = useState(props.patient);
  const [professionalId, setProfessionalId] = useState(props.professionalId);
  const [items, setItems] = useState<Item[]>(() => props.initialItems.map((i) => ({ ...i, key: key() })));
  const [notes, setNotes] = useState(props.initialNotes);
  const [validity, setValidity] = useState<string>(props.initialValidUntil ? "custom" : props.planId ? "none" : "15");
  const [customDate, setCustomDate] = useState(props.initialValidUntil ?? "");
  const [discount, setDiscount] = useState(centsToInput(props.initialDiscountCents));
  const [editing, setEditing] = useState<string | null>(null);
  // Aviso do odontograma escolhido: o próximo procedimento por dente vai para este dente.
  const [target, setTarget] = useState<Suggestion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const today = useMemo(() => todayIso(), []);
  const validUntil = validity === "none" ? null : validity === "custom" ? customDate || null : addDaysIso(today, Number(validity));
  const subtotal = useMemo(() => items.reduce((s, i) => s + i.priceCents, 0), [items]);
  const discountCents = parseBRLToCents(discount);
  const total = subtotal - (discountCents ?? 0);
  const pendingSuggestions = useMemo(() => uncoveredSuggestions(props.suggestions, items), [props.suggestions, items]);
  const procedureById = useMemo(() => new Map(props.procedures.map((p) => [p.id, p])), [props.procedures]);
  const phone = toWhatsAppNumber(patient?.detail);

  function update(itemKey: string, change: Partial<Item>) {
    setItems((list) => list.map((i) => (i.key === itemKey ? { ...i, ...change } : i)));
  }

  function addProcedure(p: Procedure) {
    const k = key();
    const tooth = p.applies_to_tooth && target ? target.tooth : null;
    setItems((list) => [...list, { key: k, procedureId: p.id, description: p.name, tooth, faces: tooth ? target!.faces : [], priceCents: p.price_cents }]);
    setError(null);
    if (p.applies_to_tooth) {
      setTarget(null);
      // Sem dente escolhido ainda: abre a escolha na própria linha.
      if (!tooth) setEditing(k);
    }
  }

  function chooseSuggestion(s: Suggestion) {
    setTarget(s);
    searchRef.current?.focus();
  }

  function submit(send: boolean) {
    if (!patient) {
      setError("Escolha o paciente.");
      return;
    }
    const missingTooth = items.find((i) => i.procedureId && procedureById.get(i.procedureId)?.applies_to_tooth && i.tooth === null);
    if (missingTooth) {
      setError(`Escolha o dente de ${missingTooth.description}.`);
      setEditing(missingTooth.key);
      return;
    }
    if (discountCents === null || discountCents > subtotal) {
      setError("Desconto inválido ou maior que o subtotal.");
      return;
    }
    if (validity === "custom" && !customDate) {
      setError("Escolha a data de validade.");
      return;
    }
    setError(null);
    // A janela do WhatsApp abre já no clique (senão o navegador bloqueia) e recebe o endereço depois de salvar.
    const tab = send ? window.open("about:blank", "_blank") : null;
    if (tab) tab.opener = null;
    const text = planWhatsAppText({
      patientName: patient.name,
      clinicName: props.clinicName,
      items,
      discountCents,
      validUntil,
      money: formatCurrency,
      date: formatIsoDate,
    });
    startTransition(async () => {
      const result = await savePlan({
        id: props.planId,
        patientId: patient.id,
        professionalId,
        notes,
        validUntil,
        discountCents,
        present: send,
        items: items.map(({ procedureId: pid, description, tooth: t, faces: f, priceCents, sessions }) => ({ procedureId: pid, description, tooth: t, faces: f, priceCents, sessionsPlanned: sessions ?? 1 })),
      });
      if (result.error && !result.id) {
        tab?.close();
        setError(result.error);
        return;
      }
      if (send) {
        const url = `https://wa.me/${phone ?? ""}?text=${encodeURIComponent(text)}`;
        if (tab) tab.location.href = url;
        else window.open(url, "_blank", "noopener");
      }
      router.push(`/orcamentos/${result.id}`);
    });
  }

  const validityOptions = [
    { value: "none", label: "Sem validade" },
    ...VALIDITY_DAYS.map((d) => ({ value: String(d), label: `${d} dias · até ${formatIsoDate(addDaysIso(today, d)).slice(0, 5)}` })),
    { value: "custom", label: "Outra data" },
  ];

  // Sem overflow-hidden no cartão: a lista da busca de procedimentos precisa passar da borda.
  return (
    <div className="rounded-[1.75rem] bg-card shadow-card lg:grid lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="min-w-0 space-y-7 p-5 sm:p-8">
        <header className="flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <h1 className="type-display">{props.title}</h1>
            <p className="text-[0.9375rem] text-muted-foreground">Monte o plano de tratamento e envie para o paciente aprovar.</p>
          </div>
          <Link
            href={props.backHref}
            aria-label="Fechar"
            className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/40"
          >
            <X className="size-4.5" aria-hidden />
          </Link>
        </header>

        <div className="grid gap-5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          {patient ? (
            <div className="space-y-1.5">
              <Label>Paciente</Label>
              <div className="flex min-h-15 items-center gap-3 rounded-2xl bg-muted p-2 pr-2.5">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-tint-sky text-sm font-bold text-tint-sky-foreground" aria-hidden>
                  {initials(patient.name)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.9375rem] font-semibold">{patient.name}</span>
                  {patient.detail ? <span className="block truncate text-[0.8125rem] text-muted-foreground">{formatPhone(patient.detail)}</span> : null}
                </span>
                {props.planId ? null : (
                  <Button type="button" variant="outline" size="sm" className="rounded-full bg-card" aria-label="Trocar paciente" onClick={() => setPatient(null)}>
                    Trocar
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <PatientPicker value={null} onChange={setPatient} />
          )}
          <SimpleSelect
            id="plan-professional"
            label="Dentista responsável"
            value={professionalId}
            onChange={setProfessionalId}
            options={props.professionals.map((p) => ({ value: p.id, label: p.name }))}
            className="w-full rounded-2xl data-[size=default]:h-15"
          />
        </div>

        <section aria-labelledby="itens-orcamento" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="itens-orcamento" className="text-sm font-semibold">
              Procedimentos
            </h2>
            <div className="flex items-center gap-3">
              <span className="text-[0.8125rem] text-muted-foreground">valores da tabela da clínica · dá para editar</span>
              <VoiceDictation
                kind="plan"
                title="Ditar orçamento"
                context={{ procedures: props.procedures.map((p) => ({ id: p.id, name: p.name })) }}
                onResult={(r) => {
                  // Itens entram na lista para revisão; nada é salvo até salvar.
                  const added: Item[] = r.data.items.map((it) => {
                    const p = props.procedures.find((x) => x.id === it.procedureId);
                    const t = p?.applies_to_tooth && it.tooth && (ALL_TEETH as number[]).includes(it.tooth) ? it.tooth : null;
                    return { key: key(), procedureId: p?.id ?? null, description: p?.name ?? it.description, tooth: t, faces: t ? it.faces : [], priceCents: p?.price_cents ?? 0 };
                  });
                  setItems((list) => [...list, ...added]);
                  if (added.some((i) => !i.procedureId)) setError("Alguns itens ditados não correspondem a procedimentos cadastrados: confira o valor antes de salvar.");
                }}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-border-soft">
            <div
              aria-hidden
              className="hidden grid-cols-[6.5rem_minmax(0,1fr)_5.5rem_8.5rem_2.5rem] gap-3 rounded-t-2xl bg-muted px-4 py-3 type-label text-subtle-foreground sm:grid"
            >
              <span>Dente</span>
              <span>Procedimento</span>
              <span className="text-center">Sessões</span>
              <span className="text-right">Valor</span>
              <span />
            </div>
            {items.length ? (
              <ul aria-label="Procedimentos do orçamento" className="divide-y divide-border-soft">
                {items.map((item) => {
                  const proc = item.procedureId ? procedureById.get(item.procedureId) : undefined;
                  const byTooth = Boolean(proc?.applies_to_tooth || item.tooth);
                  const open = editing === item.key;
                  const detail = item.tooth
                    ? item.faces.length
                      ? item.faces.map((f) => faceLabel(f, item.tooth!)).join(", ")
                      : "Dente inteiro"
                    : byTooth
                      ? "Falta escolher o dente"
                      : (proc?.category ?? null);
                  return (
                    <li key={item.key} className="px-4 py-3">
                      <div className="grid grid-cols-[5.5rem_minmax(0,1fr)_2.5rem] items-center gap-x-3 gap-y-2 sm:grid-cols-[6.5rem_minmax(0,1fr)_5.5rem_8.5rem_2.5rem]">
                        {byTooth ? (
                          <button
                            type="button"
                            aria-expanded={open}
                            aria-label={`Dente de ${item.description}: ${item.tooth ?? "escolher"}`}
                            onClick={() => setEditing(open ? null : item.key)}
                            className={cn(
                              "h-10 rounded-xl px-2 text-[0.8125rem] font-bold tabular-nums outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/40",
                              item.tooth ? "bg-muted hover:bg-border-soft" : "bg-warning-soft text-warning",
                              open && "ring-2 ring-primary",
                            )}
                          >
                            {item.tooth ?? "Escolher"}
                          </button>
                        ) : (
                          <span className="flex h-10 items-center justify-center rounded-xl bg-muted text-[0.8125rem] font-bold text-muted-foreground" aria-label="Sem dente">
                            –
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="text-[0.9375rem] font-semibold sm:truncate">{item.description}</p>
                          {detail ? <p className={cn("truncate text-[0.8125rem]", byTooth && !item.tooth ? "text-warning" : "text-muted-foreground")}>{detail}</p> : null}
                        </div>
                        <Input
                          aria-label={`Sessões de ${item.description}`}
                          type="number"
                          min={1}
                          max={50}
                          inputMode="numeric"
                          value={item.sessions ?? 1}
                          onChange={(e) => update(item.key, { sessions: Math.min(50, Math.max(1, Number(e.target.value) || 1)) })}
                          className="col-start-1 row-start-2 text-center tabular-nums sm:col-start-auto sm:row-start-auto"
                        />
                        <Input
                          aria-label={`Valor de ${item.description}`}
                          inputMode="decimal"
                          defaultValue={centsToInput(item.priceCents)}
                          onBlur={(e) => {
                            const cents = parseBRLToCents(e.target.value);
                            if (cents !== null) update(item.key, { priceCents: cents });
                            else e.target.value = centsToInput(item.priceCents);
                          }}
                          className="col-span-2 col-start-2 row-start-2 ml-auto w-36 text-right font-semibold tabular-nums sm:col-span-1 sm:col-start-auto sm:row-start-auto sm:ml-0 sm:w-full"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="col-start-3 row-start-1 text-muted-foreground sm:col-start-auto sm:row-start-auto"
                          aria-label={`Remover ${item.description}`}
                          onClick={() => setItems((list) => list.filter((i) => i.key !== item.key))}
                        >
                          <Trash2 className="size-4.5" />
                        </Button>
                      </div>
                      {open ? (
                        <div className="mt-3 flex flex-col gap-3 rounded-2xl bg-muted p-3 sm:flex-row sm:items-end">
                          <SimpleSelect
                            id={`tooth-${item.key}`}
                            label="Dente"
                            value={item.tooth ? String(item.tooth) : "none"}
                            onChange={(v) => update(item.key, { tooth: v === "none" ? null : Number(v), faces: [] })}
                            options={[{ value: "none", label: "Escolha" }, ...ALL_TEETH.map((t) => ({ value: String(t), label: String(t) }))]}
                            className="w-28 bg-card data-[size=default]:h-10"
                          />
                          <div className="min-w-0 space-y-1.5 sm:flex-1">
                            <span className="text-sm font-medium" id={`faces-${item.key}`}>
                              Faces (opcional)
                            </span>
                            <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby={`faces-${item.key}`}>
                              {FACE_ORDER.map((f) => {
                                const on = item.faces.includes(f);
                                return (
                                  <button
                                    key={f}
                                    type="button"
                                    disabled={!item.tooth}
                                    aria-pressed={on}
                                    onClick={() => update(item.key, { faces: on ? item.faces.filter((x) => x !== f) : [...item.faces, f] })}
                                    className={cn(
                                      "h-10 rounded-full px-3.5 text-[0.8125rem] font-semibold transition-colors disabled:opacity-50",
                                      on ? "bg-foreground text-background" : "bg-card hover:bg-border-soft",
                                    )}
                                  >
                                    {item.tooth ? faceLabel(f, item.tooth) : f}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                          <Button type="button" size="sm" className="self-end rounded-full" onClick={() => setEditing(null)}>
                            Pronto
                          </Button>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">Nenhum procedimento ainda. Busque na tabela logo abaixo.</p>
            )}
            <div className="space-y-2 border-t border-border-soft p-3">
              {target ? (
                <p className="flex flex-wrap items-center gap-2 px-1 text-[0.8125rem]">
                  <span>
                    Para o <strong>dente {target.tooth}</strong>
                    {target.faces.length ? ` (${target.faces.map((f) => faceLabel(f, target.tooth).toLowerCase()).join(", ")})` : ""}: escolha o procedimento.
                  </span>
                  <button type="button" className="font-semibold text-primary hover:underline" onClick={() => setTarget(null)}>
                    Cancelar
                  </button>
                </p>
              ) : null}
              <ProcedureSearch ref={searchRef} procedures={props.procedures} onPick={addProcedure} />
            </div>
          </div>

          {pendingSuggestions.length ? (
            <ul className="space-y-2" aria-label="Avisos do odontograma">
              {pendingSuggestions.map((s) => (
                <li key={`${s.tooth}-${s.condition}-${s.faces.join("")}`} className="flex items-center gap-3 rounded-2xl bg-warning-soft px-3.5 py-2.5 text-[0.8125rem] text-warning">
                  <Sparkles className="size-4 shrink-0" aria-hidden />
                  <span className="min-w-0 flex-1 text-foreground">
                    {s.condition === "missing" ? (
                      <>
                        O odontograma marca o <strong>dente {s.tooth}</strong> como ausente, e ele não está neste orçamento.
                      </>
                    ) : (
                      <>
                        O odontograma tem {s.condition === "caries" ? "cárie" : "um registro"} no <strong>dente {s.tooth}</strong>
                        {s.faces.length ? ` (${s.faces.map((f) => faceLabel(f, s.tooth).toLowerCase()).join(", ")})` : ""} que não está neste orçamento.
                      </>
                    )}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-full bg-card"
                    onClick={() => chooseSuggestion(s)}
                    aria-label={`${s.tooth} · ${conditionLabels[s.condition]}${s.faces.length ? ` (${s.faces.join(", ")})` : ""}: incluir`}
                  >
                    Incluir
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <SimpleSelect id="plan-validity" label="Validade" value={validity} onChange={setValidity} options={validityOptions} className="w-full data-[size=default]:h-12" />
            {validity === "custom" ? (
              <Input type="date" aria-label="Válido até" min={today} value={customDate} onChange={(e) => setCustomDate(e.target.value)} />
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="plan-notes">Observação para o paciente</Label>
            <Textarea id="plan-notes" rows={1} placeholder="Opcional" value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-12" />
          </div>
        </div>
      </div>

      <aside aria-label="Resumo do orçamento" className="flex flex-col gap-5 rounded-b-[1.75rem] bg-muted p-5 sm:p-8 lg:rounded-none lg:rounded-r-[1.75rem]">
        <p className="type-label text-subtle-foreground">Total</p>
        <dl className="space-y-3 text-[0.9375rem]">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd className="font-bold tabular-nums">{formatCurrency(subtotal)}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt>
              <Label htmlFor="plan-discount" className="font-normal text-muted-foreground">
                Desconto (R$)
              </Label>
            </dt>
            <dd>
              <Input
                id="plan-discount"
                inputMode="decimal"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-36 bg-card text-right font-bold tabular-nums"
              />
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3 border-t border-border pt-4">
            <dt className="font-semibold">Total</dt>
            <dd className="text-[2rem] leading-tight font-bold tracking-tight tabular-nums">{formatCurrency(Math.max(total, 0))}</dd>
          </div>
        </dl>
        {discountCents === null ? (
          <p className="text-[0.8125rem] font-semibold text-destructive">Desconto inválido. Ex.: 150,00</p>
        ) : discountCents > subtotal ? (
          <p className="text-[0.8125rem] font-semibold text-destructive">O desconto é maior que o subtotal.</p>
        ) : null}
        <p className="text-[0.8125rem] text-muted-foreground">
          {items.length === 1 ? "1 procedimento" : `${items.length} procedimentos`}. Forma de pagamento e parcelas são escolhidas na aprovação.
        </p>

        <div className="mt-auto space-y-2.5 pt-2">
          {error ? <FormMessage state={{ status: "error", message: error }} /> : null}
          <Button type="button" size="lg" className="w-full" onClick={() => submit(true)} disabled={pending || !items.length}>
            <MessageCircle aria-hidden />
            {pending ? "Salvando..." : "Salvar e enviar no WhatsApp"}
          </Button>
          <Button type="button" size="lg" variant="outline" className="w-full bg-card" onClick={() => submit(false)} disabled={pending || !items.length}>
            {props.planId ? "Salvar alterações" : "Salvar sem enviar"}
          </Button>
          {patient && !phone ? (
            <p className="text-xs text-muted-foreground">Paciente sem celular cadastrado: o WhatsApp abre para você escolher o contato.</p>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
