import { expect, test, type Page } from "@playwright/test";

import { candidateIdByEmail, demoCandidateEmail, E2E_CANDIDATE_PREFIX } from "./dados";
import { loginToPanel } from "./helpers";

/*
  Banco de talentos (Fase 5) com os dados FICTÍCIOS de scripts/dados-ficticios.mjs.
  Regiões ligadas: Samambaia → 01, 02, 03; Ceilândia e Sol Nascente → 04, 05;
  Recanto das Emas e Riacho Fundo II → 06.
*/

const results = (page: Page) => page.getByRole("list", { name: "Resultado" });

/** PDF mínimo válido (começa com %PDF). */
const fakePdf = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n");

test.describe("RH da unidade 01", () => {
  test.beforeEach(async ({ page }) => {
    await loginToPanel(page, "RH_01A");
  });

  test("vê os candidatos da região da unidade e não os de outras", async ({ page }) => {
    await page.goto("/painel/candidatos");
    await expect(results(page).getByText("Ana Beatriz Moura (Fictício)")).toBeVisible();
    await expect(page.getByText("Daniela Freitas (Fictício)")).toHaveCount(0);
    await expect(page.getByText("Possível duplicata")).toHaveCount(0);

    await page.getByLabel("Buscar por nome, e-mail ou telefone").fill("ana beatriz");
    await page.getByRole("button", { name: "Filtrar" }).click();
    await expect(results(page).getByRole("listitem")).toHaveCount(1);
  });

  test("ficha de candidato de outra unidade dá 404", async ({ page }) => {
    const otherUnit = await candidateIdByEmail(demoCandidateEmail(3)); // Daniela, Ceilândia
    // Mesma resposta de "não existe": não revela que o candidato está no banco.
    await page.goto(`/painel/candidatos/${otherUnit}`);
    await expect(page.getByRole("heading", { name: "Página não encontrada." })).toBeVisible();
    await expect(page.getByText("Daniela Freitas (Fictício)")).toHaveCount(0);
  });

  test("cadastra, envia currículo, abre o arquivo e registra observação", async ({ page }) => {
    const email = `${E2E_CANDIDATE_PREFIX}${Date.now()}@example.com`;
    await page.goto("/painel/candidatos/novo");
    await page.getByLabel("Nome completo").fill("Teste Automatizado (Fictício)");
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Região onde mora").fill("samambaia df");
    await page.getByLabel("Cargo pretendido").fill("Repositor");
    await page.getByRole("button", { name: "Cadastrar" }).click();

    await expect(page).toHaveURL(/\/painel\/candidatos\/[0-9a-f-]{36}\?cadastro=novo$/);
    await expect(page.getByText("Candidato cadastrado.")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Teste Automatizado (Fictício)" })).toBeVisible();
    await expect(page.getByText("Samambaia", { exact: true }).first()).toBeVisible();

    // Extensão .pdf com conteúdo de texto: recusado pela assinatura.
    await page.getByLabel("Enviar currículo").setInputFiles({ name: "falso.pdf", mimeType: "application/pdf", buffer: Buffer.from("não é pdf") });
    await page.getByRole("button", { name: "Enviar", exact: true }).click();
    await expect(page.getByText("O conteúdo do arquivo não corresponde ao formato.")).toBeVisible();

    await page.getByLabel("Enviar currículo").setInputFiles({ name: "curriculo-teste.pdf", mimeType: "application/pdf", buffer: fakePdf });
    await page.getByRole("button", { name: "Enviar", exact: true }).click();
    await expect(page.getByText("Currículo recebido e armazenado.")).toBeVisible();
    await expect(page.getByText("curriculo-teste.pdf").first()).toBeVisible();
    await expect(page.getByText("Vigente", { exact: true })).toBeVisible();

    // O link leva a uma URL assinada e temporária do bucket privado.
    const href = await page.getByRole("link", { name: /Abrir/ }).first().getAttribute("href");
    const response = await page.request.get(href!, { maxRedirects: 0 });
    expect(response.status()).toBe(302);
    expect(response.headers().location).toContain("/storage/v1/object/sign/curriculos/");

    await page.getByLabel("Nova observação").fill("Observação automática de teste.");
    await page.getByRole("button", { name: "Salvar observação" }).click();
    await expect(page.getByText("Observação salva.")).toBeVisible();
    await expect(page.getByText("Observação automática de teste.")).toBeVisible();
  });
});

test("RH da unidade 02 não vê as observações da unidade 01 sobre o mesmo candidato", async ({ page }) => {
  await loginToPanel(page, "RH_02A");
  const shared = await candidateIdByEmail(demoCandidateEmail(1)); // Ana Beatriz, Samambaia
  await page.goto(`/painel/candidatos/${shared}`);
  await expect(page.getByRole("heading", { level: 1, name: "Ana Beatriz Moura (Fictício)" })).toBeVisible();
  await expect(page.getByText("Disponível para o turno da tarde")).toHaveCount(0);
  await expect(page.getByText("Correções no cadastro são feitas pelo admin geral.")).toBeVisible();
});

test("e-mail já cadastrado em outra unidade: avisa sem mostrar os dados", async ({ page }) => {
  await loginToPanel(page, "RH_04A");
  await page.goto("/painel/candidatos/novo");
  await page.getByLabel("Nome completo").fill("Outra Pessoa (Fictício)");
  await page.getByLabel("E-mail").fill(demoCandidateEmail(1));
  await page.getByRole("button", { name: "Cadastrar" }).click();
  await expect(page.getByText("ainda não liberado para a sua unidade")).toBeVisible();
  await expect(page.getByText("Ana Beatriz")).toHaveCount(0);
  await expect(page.getByLabel("Nome completo")).toHaveValue("Outra Pessoa (Fictício)");
});

test.describe("admin geral", () => {
  test.beforeEach(async ({ page }) => {
    await loginToPanel(page, "GERAL");
  });

  test("filtra candidatos com região a revisar e possíveis duplicatas", async ({ page }) => {
    await page.goto("/painel/candidatos?revisao=regiao");
    await expect(results(page).getByText("João Pedro Barros (Fictício)")).toBeVisible();
    await expect(results(page).getByText("Lucas Martins (Fictício)")).toBeVisible();
    await expect(results(page).getByText("Ana Beatriz Moura (Fictício)")).toHaveCount(0);

    await page.goto("/painel/candidatos?duplicatas=sim");
    await expect(results(page).getByRole("listitem")).toHaveCount(1);
    await expect(results(page).getByText("Ana B. Moura (Fictício)")).toBeVisible();
  });

  test("vê as regiões ligadas às unidades", async ({ page }) => {
    await page.goto("/painel/regioes");
    await expect(page.getByRole("heading", { level: 1, name: "Regiões" })).toBeVisible();
    const samambaia = page.getByRole("listitem").filter({ has: page.getByText("Samambaia", { exact: true }) });
    await expect(samambaia.getByText("Unidade 01")).toBeVisible();
    await expect(samambaia.getByText("Unidade 03")).toBeVisible();
  });

  test("libera candidato para uma unidade e revoga com confirmação", async ({ page }) => {
    const id = await candidateIdByEmail(demoCandidateEmail(7)); // Isabela, Taguatinga (sem unidade)
    await page.goto(`/painel/candidatos/${id}`);
    const units = page.getByRole("region", { name: "Unidades com acesso" });

    await units.getByLabel("Liberar para a unidade").selectOption({ label: "03 · Samambaia III" });
    await units.getByRole("button", { name: "Liberar" }).click();
    await expect(units.getByText("Candidato liberado para a unidade.")).toBeVisible();
    await expect(units.getByRole("button", { name: "Revogar" })).toBeVisible();

    await units.getByRole("button", { name: "Revogar" }).click();
    await page.getByRole("dialog", { name: "Revogar acesso?" }).getByRole("button", { name: "Revogar acesso" }).click();
    await expect(units.getByText("Revogado", { exact: true })).toBeVisible();
  });
});
