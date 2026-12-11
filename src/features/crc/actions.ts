"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { subscriptionErrorMessage } from "@/lib/db-errors";
import { createClient } from "@/lib/supabase/server";

import { crcQueues } from "./labels";

type Result = { error?: string };

export async function saveCrcTemplate(queue: string, body: string): Promise<Result> {
  const parsed = z.object({ queue: z.enum(crcQueues as [string, ...string[]]), body: z.string().trim().min(1, "Escreva a mensagem.").max(1000) }).safeParse({ queue, body });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("crc_templates")
    .update({ body: parsed.data.body })
    .eq("queue", parsed.data.queue as (typeof crcQueues)[number])
    .select("id");
  if (error) return { error: subscriptionErrorMessage(error) ?? "Não foi possível salvar." };
  if (!data.length) return { error: "Sem permissão para editar." };
  revalidatePath("/configuracoes/mensagens");
  return {};
}
