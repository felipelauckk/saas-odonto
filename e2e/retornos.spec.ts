import { expect, test } from "@playwright/test";

import { admin, createTestUser, hasSupabase, seedAgenda, signIn, type TestUser } from "./support/test-user";

test.skip(!hasSupabase, "Precisa do Supabase configurado no .env.local");

let user: TestUser;
let seed: Awaited<ReturnType<typeof seedAgenda>>;

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
function shift(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function nextMonthDay(date: string) {
  const [y, m] = date.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m, 5));
  return d.toISOString().slice(0, 10);
}

test.beforeEach(async ({ page }) => {
  user = await createTestUser();
  seed = await seedAgenda(user);
  const client = admin();
  const { data: proc } = await client
    .from("procedures")
    .insert({ clinic_id: user.clinicId, name: "Limpeza", price_cents: 15000, return_months: 6 })
    .select("id")
    .single();
  const { data: other } = await client
    .from("patients")
    .insert({ clinic_id: user.clinicId, full_name: "Bruna Retorno", whatsapp: "11977776666" })
    .select("id")
    .single();
  const base = { clinic_id: user.clinicId, professional_id: seed.professionalId, procedure_id: proc!.id, reason: "Limpeza" };
  const { error } = await client.from("patient_returns").insert([
    { ...base, patient_id: seed.patientId, due_date: shift(today(), -10) },
    { ...base, patient_id: other!.id, due_date: shift(today(), -40) },
    { ...base, patient_id: other!.id, due_date: nextMonthDay(today()), reason: "Revisão" },
  ]);
  if (error) throw error;
  await signIn(page, user);
});

test.afterEach(async () => {
  await user.cleanup();
});

test("retornos: indicadores, lembrar um e vários, mensagem e lembrete automático", async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto("/retornos");
  await expect(page.getByRole("heading", { name: "Retornos", level: 1 })).toBeVisible();
  await expect(page.getByText("R$ 300,00 em consultas paradas")).toBeVisible();
  const stats = page.getByRole("list", { name: "Resumo dos retornos" });
  await expect(stats.getByRole("listitem").filter({ hasText: "Vencidos" })).toContainText("2");

  const list = page.getByRole("region", { name: "Lista de retornos" });
  await expect(list.getByRole("tab", { name: /Vencidos/ })).toHaveAttribute("aria-selected", "true");
  await expect(list.getByRole("link", { name: "Paciente Agenda" })).toBeVisible();
  // No celular o tipo some da tabela (fica só o nome do procedimento embaixo do paciente).
  if (test.info().project.name === "desktop") await expect(list.getByText("Limpeza · 6 meses").first()).toBeVisible();
  await expect(list.getByText("Nunca lembrado").filter({ visible: true }).first()).toBeVisible();

  // Um paciente.
  await list.getByRole("button", { name: "Lembrar Paciente Agenda" }).click();
  await expect(list.getByText(/Lembrete enviado/)).toBeVisible();
  await expect.poll(async () => (await admin().from("patient_returns").select("notified_at").eq("patient_id", seed.patientId).single()).data?.notified_at).not.toBeNull();
  await expect(list.getByText("Lembrete hoje").filter({ visible: true })).toBeVisible();

  // Vários de uma vez.
  await list.getByRole("checkbox", { name: "Selecionar todos com WhatsApp" }).click();
  await expect(list.getByText("2 pacientes selecionados")).toBeVisible();
  await list.getByRole("button", { name: "Lembrar os 2 pelo WhatsApp" }).click();
  await expect(list.getByText(/2 lembretes enviados/)).toBeVisible();
  await expect(list.getByText("2 pacientes selecionados")).toBeHidden();

  // Outra aba.
  await list.getByRole("tab", { name: /Próximos 30 dias/ }).click();
  await expect(list.getByRole("link", { name: "Bruna Retorno" })).toBeVisible();
  await expect(list.getByText(/vence em/).filter({ visible: true })).toBeVisible();
  await expect(list.getByRole("link", { name: "Paciente Agenda" })).toBeHidden();

  // Mensagem do lembrete com as partes que mudam.
  const box = page.getByLabel("Texto do lembrete de retorno");
  await box.fill("Oi, {{paciente}}! Está na hora da sua ");
  await page.getByRole("button", { name: "+ procedimento" }).click();
  // No celular simulado, a caixa com foco puxa a rolagem de volta para ela.
  await box.blur();
  await page.getByRole("button", { name: "Salvar mensagem" }).click();
  await expect(page.getByText("Mensagem salva.")).toBeVisible();
  const { data: tpl } = await admin().from("message_templates").select("body, active").eq("clinic_id", user.clinicId).eq("kind", "return_reminder").single();
  expect(tpl!.body).toBe("Oi, {{paciente}}! Está na hora da sua {{procedimento}}");

  // Lembrete automático: liga/desliga o modelo.
  const auto = page.getByRole("switch", { name: "Lembrete automático" });
  const wasOn = tpl!.active;
  await auto.click();
  await expect.poll(async () => (await admin().from("message_templates").select("active").eq("clinic_id", user.clinicId).eq("kind", "return_reminder").single()).data?.active).toBe(!wasOn);
  await expect(page.getByRole("list", { name: "Regras de retorno" })).toContainText("Limpeza");
  await expect(page.getByRole("list", { name: "Regras de retorno" })).toContainText("a cada 6 meses");
});

test("CRC antigo leva para Retornos e o menu mostra Retornos", async ({ page }, info) => {
  await page.goto("/crc");
  await expect(page).toHaveURL(/\/retornos$/);
  // No celular o menu fica na gaveta.
  if (info.project.name === "celular") await page.getByRole("button", { name: "Abrir menu" }).click();
  await expect(page.getByRole("link", { name: "Retornos" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "CRC" })).toHaveCount(0);
});
