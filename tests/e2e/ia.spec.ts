import { expect, test } from "@playwright/test";

import { seedAiCandidate } from "./dados";
import { loginToPanel } from "./helpers";

/*
  Inteligência artificial (Fase 7) com um candidato FICTÍCIO preparado em
  tests/e2e/dados.ts (análises gravadas direto, sem chamar a IA).
*/

let seed: Awaited<ReturnType<typeof seedAiCandidate>>;
test.beforeAll(async () => {
  seed = await seedAiCandidate();
});

test("RH vê as sugestões da IA com o nível de confiança e pode pedir nova leitura", async ({ page }) => {
  await loginToPanel(page, "RH_01A");
  await page.goto(`/painel/candidatos/${seed.candidateId}`);
  const section = page.getByRole("region", { name: "Perfil profissional" });
  await expect(section.getByText("Sugestões da IA")).toBeVisible();
  await expect(section.getByText("Operadora de caixa · Mercado Exemplo")).toBeVisible();
  await expect(section.getByText("Inferido").first()).toBeVisible();
  await expect(section.getByText("5 anos e 10 meses")).toBeVisible();
  await expect(section.getByText("Pretensão salarial")).toBeVisible();
  await expect(section.getByText(/Teste · teste-e2e/)).toBeVisible();
  // Só o admin geral aprova o perfil.
  await expect(section.getByRole("link", { name: "Revisar e aprovar" })).toHaveCount(0);

  await section.getByRole("button", { name: "Ler o currículo de novo" }).click();
  await expect(section.getByText("Na fila da IA.")).toBeVisible();
});

test("responsável vê a nota, a análise detalhada, o histórico e o relatório", async ({ page }) => {
  await loginToPanel(page, "RESP_01");
  await page.goto(`/painel/vagas/${seed.jobId}`);
  const item = page.getByRole("list", { name: "Candidatos em Triagem" }).getByRole("listitem").filter({ hasText: seed.name });
  await expect(item.getByText("82,5")).toBeVisible();

  await item.getByRole("link", { name: /Abrir candidatura/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: seed.name })).toBeVisible();
  const table = page.getByRole("table", { name: "Avaliação por critério" });
  await expect(table.getByRole("row", { name: /Experiência relacionada à função 30 90/ })).toBeVisible();
  await expect(table.getByText("Calculado pelo sistema").first()).toBeVisible();
  await expect(page.getByText("Sem informação")).toBeVisible();
  await expect(page.getByText("Confirmar: Disponibilidade aos fins de semana")).toBeVisible();
  await expect(page.getByRole("list", { name: "Histórico de análises" }).getByText(/compatibilidade-v1 · critérios v1/)).toBeVisible();

  await page.getByRole("button", { name: "Comparar de novo" }).click();
  await expect(page.getByText("Na fila da IA.")).toBeVisible();

  await page.goto(`/painel/vagas/${seed.jobId}/relatorio`);
  await expect(page.getByRole("heading", { level: 1, name: /Relatório: Operador\(a\) de caixa/ })).toBeVisible();
  await expect(page.getByRole("link", { name: seed.name })).toBeVisible();
  // Candidato sem análise não tem quadro de detalhes: o nome não é link.
  const summary = page.getByRole("list").filter({ hasText: "Sem análise" });
  await expect(summary.getByRole("listitem").filter({ hasText: "Sem análise" }).first().getByRole("link")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Imprimir ou salvar em PDF" })).toBeVisible();
  // Na impressão, o menu do painel some e entra o cabeçalho de emissão.
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("navigation", { name: "Painel" })).toBeHidden();
  await expect(page.getByText(/Emitido em .+ por .+ · Documento interno e confidencial/)).toBeVisible();
});

test("RH de outra unidade não abre a análise", async ({ page }) => {
  await loginToPanel(page, "RH_04A");
  await page.goto(`/painel/vagas/${seed.jobId}/candidaturas/${seed.applicationId}`);
  await expect(page.getByText("Página não encontrada.")).toBeVisible();
});

test("admin geral revisa, corrige e aprova o perfil", async ({ page }) => {
  await loginToPanel(page, "GERAL");
  await page.goto(`/painel/candidatos/${seed.candidateId}`);
  await page.getByRole("link", { name: "Revisar e aprovar" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Revisar perfil profissional" })).toBeVisible();

  await page.getByLabel(/^Disponibilidade/).fill("Fins de semana e feriados");
  await page.getByLabel("Competências (uma por linha)").fill("Comunicação\nAgilidade\nTrabalho em equipe");
  await page.getByRole("button", { name: "Aprovar perfil" }).click();

  await expect(page).toHaveURL(new RegExp(`/painel/candidatos/${seed.candidateId}\\?perfil=aprovado$`));
  const section = page.getByRole("region", { name: "Perfil profissional" });
  await expect(section.getByText("Revisado pelo admin geral")).toBeVisible();
  await expect(section.getByText("Fins de semana e feriados")).toBeVisible();
  await expect(section.getByText("Trabalho em equipe")).toBeVisible();
  await expect(section.getByText(/Aprovado por .+ em/)).toBeVisible();
});

test("RH não abre a revisão do perfil", async ({ page }) => {
  await loginToPanel(page, "RH_01A");
  await page.goto(`/painel/candidatos/${seed.candidateId}/perfil`);
  await expect(page).not.toHaveURL(/\/perfil$/);
});
