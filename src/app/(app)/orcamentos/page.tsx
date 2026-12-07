import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { FileText, Plus } from "lucide-react";
import { cn } from "cn";

import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import { PlanDocument, PlanDocumentSkeleton } from "@/features/plans/components/plan-document";
import { PlansList } from "@/features/plans/components/plans-list";
import { planStatusLabels, planStatuses, type PlanStatus } from "@/features/plans/labels";
import { listPlans } from "@/features/plans/queries";
import { requireClinic } from "@/features/tenancy/guards";

export const metadata: Metadata = { title: "Orçamentos" };

const FILTERS: { value: string; label: string }[] = [
  { value: "", label: "Em aberto" },
  ...planStatuses.filter((s) => !["draft", "presented"].includes(s)).map((s) => ({ value: s, label: planStatusLabels[s] })),
  { value: "todos", label: "Todos" },
];

export default async function Page({ searchParams }: PageProps<"/orcamentos">) {
  await requireClinic();
  const { status, ver } = await searchParams;
  const current = typeof status === "string" ? status : "";
  const filter: PlanStatus | "open" | null =
    current === "todos" ? null : planStatuses.includes(current as PlanStatus) ? (current as PlanStatus) : "open";
  const plans = await listPlans({ status: filter });
  // Orçamento aberto ao lado (tela larga): o escolhido na lista, ou o primeiro.
  const selected = plans.find((p) => p.id === ver) ?? plans[0] ?? null;
  const selectHref = (id: string) => {
    const qs = new URLSearchParams();
    if (current) qs.set("status", current);
    qs.set("ver", id);
    return `/orcamentos?${qs}`;
  };

  const newButton = (
    <Link href="/orcamentos/novo" className={buttonVariants()}>
      <Plus aria-hidden />
      Novo orçamento
    </Link>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Orçamentos" description="Planos de tratamento apresentados aos pacientes." actions={newButton} />
      <nav className="flex flex-wrap gap-2" aria-label="Filtrar orçamentos">
        {FILTERS.map((f) => (
          <Link
            key={f.value}
            href={f.value ? `/orcamentos?status=${f.value}` : "/orcamentos"}
            aria-current={current === f.value ? "page" : undefined}
            className={cn(
              "inline-flex h-10 items-center rounded-full px-4 text-[0.8125rem] font-bold transition-colors pointer-coarse:h-11",
              current === f.value ? "bg-foreground text-background" : "bg-card text-muted-foreground shadow-card hover:text-foreground",
            )}
          >
            {f.label}
          </Link>
        ))}
      </nav>
      {plans.length ? (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
          <PlansList plans={plans} selectedId={selected?.id ?? null} selectHref={selectHref} />
          {selected ? (
            <div className="hidden self-stretch xl:block">
              <Suspense key={selected.id} fallback={<PlanDocumentSkeleton />}>
                <PlanDocument planId={selected.id} />
              </Suspense>
            </div>
          ) : null}
        </div>
      ) : (
        <EmptyState icon={FileText} title="Nenhum orçamento aqui" description="Crie um orçamento a partir da ficha do paciente ou pelo botão acima." />
      )}
    </div>
  );
}
