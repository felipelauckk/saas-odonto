import "server-only";

import { fetchAll } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { addDays } from "@/lib/timezone";

import type { CrcQueue } from "./labels";
import { buildBoard, type CrcContact, type CrcItem } from "./logic";

/** Filas da CRC com histórico de contatos e modelos de mensagem. */
export async function getCrcBoard(today: string) {
  const supabase = await createClient();
  const [itemsRes, contactsRes, templatesRes] = await Promise.all([
    supabase.rpc("crc_items"),
    fetchAll((a, b) =>
      supabase
        .from("crc_contacts")
        .select("id, queue, item_key, channel, outcome, notes, next_contact_on, created_at, created_by")
        .gte("created_at", `${addDays(today, -365)}T00:00:00Z`)
        .order("created_at", { ascending: false })
        .order("id")
        .range(a, b),
    ).then((data) => ({ data, error: null })),
    supabase.from("crc_templates").select("queue, body"),
  ]);
  if (itemsRes.error) throw itemsRes.error;
  if (contactsRes.error) throw contactsRes.error;

  const authorIds = [...new Set((contactsRes.data ?? []).map((c) => c.created_by).filter((id): id is string => Boolean(id)))];
  const { data: profiles } = authorIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", authorIds)
    : { data: [] as { id: string; full_name: string | null }[] };
  const nameById = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));

  const items: CrcItem[] = (itemsRes.data ?? []).map((r) => ({
    queue: r.queue,
    itemKey: r.item_key,
    patientId: r.patient_id,
    patientName: r.patient_name,
    phone: r.phone,
    refId: r.ref_id,
    amountCents: r.amount_cents,
    refDate: r.ref_date,
  }));
  const contacts: CrcContact[] = (contactsRes.data ?? []).map((c) => ({
    id: c.id,
    queue: c.queue,
    itemKey: c.item_key,
    channel: c.channel,
    outcome: c.outcome,
    notes: c.notes,
    nextContactOn: c.next_contact_on,
    createdAt: c.created_at,
    authorName: c.created_by ? (nameById.get(c.created_by) ?? null) : null,
  }));
  const templates = Object.fromEntries((templatesRes.data ?? []).map((t) => [t.queue, t.body])) as Partial<Record<CrcQueue, string>>;
  return { ...buildBoard(items, contacts, today), templates };
}
