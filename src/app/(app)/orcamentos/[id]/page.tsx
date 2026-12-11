import type { Metadata } from "next";

import { logAccess } from "@/features/audit/log";
import { notFound } from "next/navigation";
import { z } from "zod";

import { PlanDetailView } from "@/features/plans/components/plan-detail";
import { getPlan } from "@/features/plans/queries";
import { requireClinic } from "@/features/tenancy/guards";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Orçamento" };

export default async function Page({ params }: PageProps<"/orcamentos/[id]">) {
  const session = await requireClinic();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const detail = await getPlan(id);
  if (!detail) notFound();
  const { plan, items, receivables } = detail;
  await logAccess("view", "treatment_plans", plan.patient_id, plan.id);

  const supabase = await createClient();
  const { data: paymentMethods } = await supabase.from("payment_methods").select("id, name").eq("active", true).order("created_at");

  return (
    <div className="mx-auto max-w-6xl">
      <PlanDetailView
        plan={{
          id: plan.id,
          status: plan.status,
          total_cents: plan.total_cents,
          discount_cents: plan.discount_cents,
          installments: plan.installments,
          notes: plan.notes,
          valid_until: plan.valid_until,
          created_at: plan.created_at,
          approved_at: plan.approved_at,
          patientId: plan.patient_id,
          patientName: plan.patients?.full_name ?? "",
          professionalName: plan.professionals?.name ?? "",
          paymentMethodName: plan.payment_methods?.name ?? null,
        }}
        items={items}
        receivables={receivables}
        paymentMethods={paymentMethods ?? []}
        canMarkDone={["owner", "manager", "dentist"].includes(session.clinic.role)}
        canEditLab={["owner", "manager"].includes(session.clinic.role)}
      />
    </div>
  );
}
