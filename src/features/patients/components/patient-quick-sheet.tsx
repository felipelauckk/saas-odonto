import Link from "next/link";
import { cn } from "cn";

import { StatusBadge } from "@/components/app/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { ageFromBirthDate } from "@/lib/dates";
import { formatPhone } from "@/lib/documents";
import { formatCurrency, formatDate } from "@/lib/format";
import { initials } from "@/lib/initials";

import type { PatientListRow } from "../queries";
import { getPatientQuick } from "../queries";
import { patientSituation } from "../situation";
import { lastVisitLabel, nextVisitLabel, patientSince } from "../summary";

const SHELL = "sticky top-4 flex flex-col overflow-hidden rounded-card bg-card shadow-card";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 border-t border-border-soft py-2.5">
      <dt className="text-xs text-subtle-foreground">{label}</dt>
      <dd className="text-[0.8125rem] font-bold tabular-nums">{children}</dd>
    </div>
  );
}

/**
 * Ficha rápida ao lado da lista (só na tela larga): quem é o paciente, a
 * situação, o que vem pela frente e os últimos procedimentos, com atalhos para
 * a ficha completa e para marcar consulta.
 */
export async function PatientQuickSheet({ patient, showBalance, sourceName }: { patient: PatientListRow; showBalance: boolean; sourceName: string | null }) {
  const quick = await getPatientQuick(patient.id);
  const situation = patientSituation({
    overdueCents: Number(patient.overdue_cents),
    returnOverdue: patient.return_overdue,
    inTreatment: patient.in_treatment,
    openQuote: patient.open_quote,
    lastVisitAt: patient.last_visit_at,
    nextVisitAt: patient.next_visit_at,
  });
  const phone = patient.phone ?? patient.whatsapp;
  const open = Number(patient.open_cents);
  const overdue = Number(patient.overdue_cents) > 0;
  const headingId = `ficha-rapida-${patient.id}`;

  return (
    <aside aria-labelledby={headingId} className={SHELL}>
      <div className="flex flex-col items-center gap-2 bg-[radial-gradient(16rem_9rem_at_50%_-20%,var(--accent)_0%,transparent_75%)] px-5 pt-6 pb-4 text-center">
        <span aria-hidden className="flex size-16 items-center justify-center rounded-[1.375rem] bg-card text-xl font-extrabold shadow-card ring-1 ring-border-soft">
          {initials(patient.full_name)}
        </span>
        <h2 id={headingId} className="text-lg font-bold tracking-tight">
          {patient.full_name}
        </h2>
        <p className="text-[0.8125rem] text-subtle-foreground tabular-nums">
          {[patient.birth_date ? `${ageFromBirthDate(patient.birth_date)} anos` : null, phone ? formatPhone(phone) : "Sem telefone"].filter(Boolean).join(" · ")}
        </p>
        <div className="flex flex-wrap justify-center gap-1.5">
          {patient.archived_at ? <StatusBadge tone="neutral">Inativo</StatusBadge> : <StatusBadge tone={situation.tone}>{situation.label}</StatusBadge>}
          {showBalance && open > 0 ? (
            <StatusBadge tone={overdue ? "danger" : "warning"} className="tabular-nums">
              {formatCurrency(open)} em aberto
            </StatusBadge>
          ) : null}
        </div>
      </div>

      <dl className="px-5 pb-1">
        <Row label="Próxima consulta">
          {quick?.next ? (
            [nextVisitLabel(quick.next.startsAt), quick.next.professional].filter(Boolean).join(" · ")
          ) : (
            <span className="font-medium text-muted-foreground">Nenhuma marcada</span>
          )}
        </Row>
        <Row label="Última visita">
          {patient.last_visit_at ? lastVisitLabel(patient.last_visit_at, null) : <span className="font-medium text-muted-foreground">Nenhuma ainda</span>}
        </Row>
        {quick ? (
          <Row label="Paciente desde">
            {patientSince(quick.createdAt)} · {quick.visits === 1 ? "1 consulta" : `${quick.visits} consultas`}
          </Row>
        ) : null}
        {quick?.plan ? (
          <Row label="Plano de tratamento">
            {quick.plan.done} de {quick.plan.total} feitos
          </Row>
        ) : null}
        <Row label="Como conheceu">{sourceName ?? <span className="font-medium text-muted-foreground">Não informado</span>}</Row>
      </dl>

      {quick?.recent.length ? (
        <section aria-label="Últimos procedimentos" className="flex flex-col gap-2 px-5 pt-2.5">
          <h3 className="type-label text-subtle-foreground">Últimos procedimentos</h3>
          <ul className="flex flex-col gap-2">
            {quick.recent.map((item, i) => (
              <li key={item.id} className="flex items-center gap-2.5">
                <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", i === 0 ? "bg-primary" : "bg-subtle-foreground/50")} />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-[0.8125rem] font-semibold">{item.description}</span>
                  <span className="text-xs text-subtle-foreground tabular-nums">{[formatDate(item.doneAt), item.professional].filter(Boolean).join(" · ")}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="flex gap-2 px-5 pt-4 pb-5">
        <Link href={`/pacientes/${patient.id}`} className={cn(buttonVariants(), "flex-1")}>
          Abrir ficha
        </Link>
        {patient.archived_at ? null : (
          <Link href={`/agenda?paciente=${patient.id}`} className={cn(buttonVariants({ variant: "outline" }), "flex-1")}>
            Agendar
          </Link>
        )}
      </div>
    </aside>
  );
}

/** Enquanto a ficha rápida carrega. */
export function PatientQuickSheetSkeleton() {
  return (
    <div aria-hidden className={cn(SHELL, "h-[30rem] animate-pulse items-center gap-3 px-5 pt-6")}>
      <span className="size-16 rounded-[1.375rem] bg-muted" />
      <span className="h-5 w-40 rounded-full bg-muted" />
      <span className="h-4 w-28 rounded-full bg-muted" />
    </div>
  );
}
