import { expect, test } from "@playwright/test";

import { admin, createTestUser, hasSupabase, seedClinical, signIn, type TestUser } from "./support/test-user";

test.skip(!hasSupabase, "Precisa do Supabase configurado no .env.local");

let user: TestUser;
let patientId: string;

test.beforeEach(async ({ page }) => {
  user = await createTestUser();
  ({ patientId } = await seedClinical(user));
  // Cárie no odontograma para a sugestão.
  await admin().from("tooth_records").insert({ clinic_id: user.clinicId, patient_id: patientId, tooth: 26, faces: ["O"], condition: "caries" });
  await signIn(page, user);
});

test.afterEach(async () => {
  await user.cleanup();
});

async function selectOption(page: import("@playwright/test").Page, label: string, option: string) {
  await page.getByLabel(label, { exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

/** Busca na tabela da clínica, inclui e (se pedido) troca o valor da linha. */
async function addProcedure(page: import("@playwright/test").Page, name: string, value?: string) {
  await page.getByRole("combobox", { name: "Adicionar procedimento" }).fill(name);
  await page.getByRole("option").filter({ has: page.getByText(name, { exact: true }) }).click();
  if (value) {
    const input = page.getByLabel(`Valor de ${name}`);
    await input.fill(value);
    await input.blur();
  }
}

test("monta, aprova em parte, gera parcelas, realiza e baixa o PDF", async ({ page }) => {
  await page.goto(`/pacientes/${patientId}/orcamentos`);
  await page.getByRole("link", { name: "Novo orçamento" }).click();

  // Sugestão do odontograma: o próximo procedimento por dente vai para o 26 (oclusal).
  await page.getByRole("button", { name: /26 · Cárie \(O\)/ }).click();
  await addProcedure(page, "Restauração em resina - 1 face", "250,00");
  await page.getByRole("button", { name: "Dente de Restauração em resina - 1 face: 26" }).click();
  await expect(page.getByLabel("Dente", { exact: true })).toContainText("26");
  await page.getByRole("button", { name: "Oclusal" }).click();
  await page.getByRole("button", { name: "Oclusal" }).click();
  await expect(page.getByRole("button", { name: "Oclusal" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Pronto" }).click();

  await addProcedure(page, "Profilaxia (limpeza)", "150,00");
  await expect(page.getByRole("complementary", { name: "Resumo do orçamento" }).getByText("R$ 400,00").first()).toBeVisible();

  await page.getByRole("button", { name: "Salvar sem enviar" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Orçamento" })).toBeVisible();
  await expect(page.getByText("Rascunho")).toBeVisible();
  await expect(page.getByText("Dente 26 · Oclusal")).toBeVisible();

  // PDF
  const pdf = await page.request.get(page.url() + "/pdf");
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 4).toString()).toBe("%PDF");

  // Aprovação parcial em 2x
  await page.getByRole("button", { name: "Aprovar" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Profilaxia (limpeza)").click();
  await selectOption(page, "Parcelas", "2x");
  await expect(dialog.getByText("R$ 250,00").first()).toBeVisible();
  await dialog.getByRole("button", { name: "Aprovar e gerar parcelas" }).click();
  await expect(dialog).toBeHidden();

  await expect(page.getByText("Aprovado em parte")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: /^1\/2 ·/ })).toContainText("R$ 125,00");
  await expect(page.getByRole("listitem").filter({ hasText: /^2\/2 ·/ })).toContainText("R$ 125,00");

  // Realizar o item aprovado conclui o orçamento
  await page.getByRole("checkbox", { name: "Restauração em resina - 1 face: realizado" }).click();
  await expect(page.getByText("Concluído")).toBeVisible();
});

test("recusar orçamento", async ({ page }) => {
  await page.goto(`/orcamentos/novo?paciente=${patientId}`);
  await addProcedure(page, "Clareamento de consultório", "800,00");
  await page.getByRole("button", { name: "Salvar sem enviar" }).click();
  await page.getByRole("button", { name: "Recusar" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Recusar" }).click();
  await expect(page.getByText("Recusado")).toBeVisible();
  await expect(page.getByRole("button", { name: "Aprovar" })).toHaveCount(0);

  await page.goto("/orcamentos?status=rejected");
  await expect(page.getByRole("link", { name: /Paciente Prontuário/ })).toBeVisible();
  if (test.info().project.name === "desktop") {
    // Tela larga: o orçamento abre ao lado da lista, como documento.
    const doc = page.getByRole("article", { name: "Paciente Prontuário" });
    await expect(doc.getByRole("table", { name: "Itens do orçamento" })).toBeVisible();
    await doc.getByRole("link", { name: "Abrir orçamento" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Orçamento" })).toBeVisible();
  }
});

test("procedimento em sessões: 1 de 2, depois realizado", async ({ page }) => {
  await page.goto(`/orcamentos/novo?paciente=${patientId}`);
  await addProcedure(page, "Clareamento de consultório", "800,00");
  await page.getByLabel("Sessões de Clareamento de consultório").fill("2");
  await page.getByRole("button", { name: "Salvar sem enviar" }).click();
  await page.getByRole("button", { name: "Aprovar" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Aprovar e gerar parcelas" }).click();
  await expect(page.getByText("0 de 2 sessões")).toBeVisible();

  await page.getByRole("button", { name: "Registrar sessão: Clareamento de consultório" }).click();
  await expect(page.getByText("1 de 2 sessões")).toBeVisible();
  await page.getByRole("button", { name: "Registrar sessão: Clareamento de consultório" }).click();
  await expect(page.getByText("2 de 2 sessões")).toBeVisible();
  await expect(page.getByText("Concluído")).toBeVisible();
});

test("desconto na criação e envio pelo WhatsApp", async ({ page, context }) => {
  // O WhatsApp de verdade não abre no teste: a aba nova recebe uma página vazia.
  await context.route("https://wa.me/**", (route) => route.fulfill({ body: "ok" }));
  await page.goto(`/orcamentos/novo?paciente=${patientId}`);
  await addProcedure(page, "Clareamento de consultório", "800,00");
  await page.getByLabel("Desconto (R$)").fill("50,00");
  const summary = page.getByRole("complementary", { name: "Resumo do orçamento" });
  await expect(summary.getByText("R$ 750,00")).toBeVisible();

  const popup = page.waitForEvent("popup");
  await page.getByRole("button", { name: "Salvar e enviar no WhatsApp" }).click();
  const tab = await popup;
  await tab.waitForURL(/wa\.me/);
  const text = new URL(tab.url()).searchParams.get("text") ?? "";
  expect(text).toContain("Clareamento de consultório: R$\u00a0800,00");
  expect(text).toContain("Desconto: R$\u00a050,00");
  expect(text).toContain("Total: R$\u00a0750,00");
  await tab.close();

  await expect(page.getByRole("heading", { level: 1, name: "Orçamento" })).toBeVisible();
  await expect(page.getByText("Apresentado")).toBeVisible();
  await expect(page.getByText("R$ 750,00").first()).toBeVisible();
  await page.getByRole("button", { name: "Aprovar" }).click();
  await expect(page.getByRole("dialog").getByLabel("Desconto (R$)")).toHaveValue("50,00");
});
