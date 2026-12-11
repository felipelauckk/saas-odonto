"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { sendReturnReminder } from "@/features/messaging/service";
import { getSessionContext } from "@/features/tenancy/queries";
import { isMessagingConfigured } from "@/lib/messaging";
import { createClient } from "@/lib/supabase/server";

type Result = { error?: string; message?: string };

const idsSchema = z.array(z.uuid()).min(1, "Escolha ao menos um paciente.").max(200, "No máximo 200 por vez.");

/** "Lembrar" (um ou vários): os retornos são lidos com a sessão (RLS) antes do envio. */
export async function remindReturns(ids: string[]): Promise<Result> {
  const parsed = idsSchema.safeParse(ids);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Seleção inválida." };
  const session = await getSessionContext();
  if (!session?.clinic || session.clinic.role === "dentist") return { error: "Só a recepção e a gestão enviam lembretes." };
  const supabase = await createClient();
  const { data } = await supabase.from("patient_returns").select("id").in("id", parsed.data).eq("status", "pending");
  if (!data?.length) return { error: "Esses retornos não estão mais pendentes." };

  let sent = 0;
  let failed = 0;
  for (const r of data) {
    const { status } = await sendReturnReminder(r.id);
    if (status === "failed") failed++;
    else sent++;
  }
  revalidatePath("/retornos");
  if (!sent) return { error: failed === 1 ? "Não foi possível enviar: confira o WhatsApp do paciente." : "Nenhum lembrete saiu: confira o WhatsApp dos pacientes." };
  const simulated = isMessagingConfigured() ? "" : " (envio simulado: WhatsApp não configurado)";
  const base = sent === 1 ? "Lembrete enviado" : `${sent} lembretes enviados`;
  const fail = failed ? ` · ${failed} sem WhatsApp válido` : "";
  return { message: `${base}${simulated}${fail}.` };
}
