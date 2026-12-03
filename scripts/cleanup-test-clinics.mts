/**
 * Limpeza única da produção (29/11/2026): apaga as clínicas criadas por testes
 * antigos (antes do banco de testes separado), com todos os dados e arquivos,
 * e as contas de acesso de teste que só pertenciam a elas.
 *
 * Mantém a clínica KEEP e qualquer conta que não seja de teste (@example.com).
 * Uso: npx tsx scripts/cleanup-test-clinics.mts [--apply]   (sem --apply só mostra)
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { purgeClinic } from "../src/test/purge-clinic.ts";

const KEEP = "4fa00a3b-575e-42ea-b82d-21710d52d9df"; // Clínica Teste
const KEEP_EMAILS = new Set(["clinicateste@example.com"]);
const apply = process.argv.includes("--apply");

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

async function allUsers() {
  const users: { id: string; email: string | undefined }[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    users.push(...data.users.map((u) => ({ id: u.id, email: u.email })));
    if (data.users.length < 1000) break;
  }
  return users;
}

const { data: clinics, error } = await admin.from("clinics").select("id, name").neq("id", KEEP);
if (error) throw error;
const { data: members } = await admin.from("clinic_members").select("user_id, clinic_id");
const users = await allUsers();
const { data: platformAdmins } = await admin.from("platform_admins").select("user_id");
const superadmins = new Set((platformAdmins ?? []).map((a) => a.user_id));

const doomed = new Set(clinics!.map((c) => c.id));
const keptMembers = new Set((members ?? []).filter((m) => !doomed.has(m.clinic_id)).map((m) => m.user_id));
const removableUsers = users.filter((u) => u.email?.endsWith("@example.com") && !KEEP_EMAILS.has(u.email) && !keptMembers.has(u.id) && !superadmins.has(u.id));
const keptUsers = users.filter((u) => !removableUsers.includes(u));

const prefixes = new Map<string, number>();
for (const c of clinics!) {
  const p = c.name.replace(/\s[0-9a-f]{8}$/, "");
  prefixes.set(p, (prefixes.get(p) ?? 0) + 1);
}
console.log(`Clínicas a apagar: ${clinics!.length}`);
console.log([...prefixes.entries()].map(([p, n]) => `  ${p}: ${n}`).join("\n"));
console.log(`Contas de teste a apagar: ${removableUsers.length}`);
console.log(`Superadmins (nunca apagados): ${users.filter((u) => superadmins.has(u.id)).map((u) => u.email).join(", ") || "nenhum"}`);
console.log(`Contas mantidas: ${keptUsers.length} -> ${keptUsers.map((u) => u.email).join(", ")}`);

if (!apply) {
  console.log("\nEnsaio: nada foi apagado. Rode com --apply para apagar.");
  process.exit(0);
}

let ok = 0;
const failed: string[] = [];
for (const c of clinics!) {
  try {
    await purgeClinic(admin as unknown as SupabaseClient, c.id);
    ok++;
  } catch (e) {
    failed.push(`${c.name}: ${e instanceof Error ? e.message : e}`);
  }
}
let usersDeleted = 0;
for (const u of removableUsers) {
  const { error: delError } = await admin.auth.admin.deleteUser(u.id);
  if (delError) failed.push(`conta ${u.email}: ${delError.message}`);
  else usersDeleted++;
}
const { count } = await admin.from("clinics").select("id", { count: "exact", head: true });
console.log(`\nApagadas: ${ok} clínicas e ${usersDeleted} contas. Clínicas restantes: ${count}.`);
if (failed.length) console.log(`Falhas (${failed.length}):\n${failed.join("\n")}`);
