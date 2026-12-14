import { expect, test, type Page } from "@playwright/test";

import { candidateIdByEmail, demoCandidateEmail, E2E_JOB_PREFIX, jobIdByTitle } from "./dados";
import { loginToPanel } from "./helpers";

/*
  Gestão de vagas (Fase 6) com os dados FICTÍCIOS de scripts/dados-ficticios.mjs:
  U01: "Operador(a) de caixa — turno da tarde" (aberta, Ana Beatriz e Carlos) e
       "Repositor(a) noturno" (rascunho); U04: "Açougueiro(a)" (aberta);
  U06: "Padeiro(a) — madrugada" (pausada); U02: "Fiscal de loja" (encerrada, Ana Beatriz).
*/

const jobsList = (page: Page) => page.getByRole("list", { name: "Resultado" });

test.describe("responsável da unidade 01", () => {
  test.beforeEach(async ({ page }) => {
    await loginToPanel(page, "RESP_01");
  });

  test("vê só as vagas da própria unidade", async ({ page }) => {
    await page.goto("/painel/vagas");
    await expect(jobsList(page).getByText("Operador(a) de caixa — turno da tarde (Fictício)")).toBeVisible();
    await expect(jobsList(page).getByText("Repositor(a) noturno (Fictício)")).toBeVisible();
    await expect(page.getByText("Açougueiro(a) (Fictício)")).toHaveCount(0);
    await expect(page.getByLabel("Unidade")).toHaveCount(0);
  });

  test("vaga de outra unidade dá 404", async ({ page }) => {
    const otherUnit = await jobIdByTitle("Açougueiro(a) (Fictício)");
    await page.goto(`/painel/vagas/${otherUnit}`);
    await expect(page.getByRole("heading", { name: "Página não encontrada." })).toBeVisible();
  });

  test("cria, recebe candidato, pausa, encerra e duplica uma vaga", async ({ page }) => {
    const title = `${E2E_JOB_PREFIX} ${Date.now()} (Fictício)`;
    await page.goto("/painel/vagas/nova");
    await page.getByLabel("Título da vaga").fill(title);
    await page.getByLabel("Requisitos obrigatórios").fill("Ensino médio completo\nDisponibilidade aos sábados");

    // Publicar exige cargo.
    await page.getByRole("button", { name: "Publicar vaga" }).click();
    await expect(page.getByText("Escolha o cargo para abrir a vaga.")).toBeVisible();
    await expect(page.getByLabel("Título da vaga")).toHaveValue(title);

    await page.getByLabel("Cargo").selectOption({ label: "Repositor(a)" });
    await page.getByLabel("Escolaridade mínima").selectOption({ label: "Médio completo" });
    await page.getByRole("button", { name: "Publicar vaga" }).click();

    await expect(page).toHaveURL(/\/painel\/vagas\/[0-9a-f-]{36}\?vaga=publicada$/);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByText("Aberta", { exact: true })).toBeVisible();
    await expect(page.getByText("Disponibilidade aos sábados")).toBeVisible();

    // Adiciona um candidato liberado para a unidade (Carlos, Samambaia).
    await page.getByLabel("Buscar candidato liberado para a unidade").fill("carlos eduardo");
    await page.getByRole("button", { name: "Buscar" }).click();
    await page.getByRole("list", { name: "Candidatos disponíveis" }).getByRole("button", { name: /Adicionar/ }).click();
    const inJob = page.getByRole("list", { name: "Candidatos em Triagem" });
    await expect(inJob.getByRole("link", { name: "Carlos Eduardo Lima (Fictício)", exact: true })).toBeVisible();
    await expect(page.getByRole("list", { name: "Funil da vaga" }).getByText("Triagem: 1")).toBeVisible();

    // Retira (associação errada).
    await inJob.getByRole("button", { name: "Retirar" }).click();
    await page.getByRole("dialog", { name: "Retirar da vaga?" }).getByRole("button", { name: "Retirar da vaga" }).click();
    await expect(page.getByText("Nenhum candidato nesta vaga ainda.")).toBeVisible();

    // Pausa: não recebe candidatos.
    await page.getByRole("button", { name: "Pausar" }).click();
    await expect(page.getByText("Vaga pausada: reabra para adicionar candidatos.")).toBeVisible();

    // Encerrar exige motivo; depois é definitivo.
    await page.getByRole("button", { name: "Encerrar vaga" }).click();
    const dialog = page.getByRole("dialog", { name: "Encerrar vaga?" });
    await dialog.getByRole("button", { name: "Encerrar vaga" }).click();
    await expect(dialog.getByText("Escolha o motivo do encerramento.")).toBeVisible();
    await dialog.getByLabel("Motivo").selectOption({ label: "Vaga cancelada" });
    await dialog.getByRole("button", { name: "Encerrar vaga" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText("Encerrada", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Editar" })).toHaveCount(0);

    // O histórico (auditoria) é só do admin geral.
    await expect(page.getByRole("heading", { name: "Histórico da vaga" })).toHaveCount(0);
    const createdJobUrl = page.url();

    // Duplicar abre a cópia como rascunho.
    await page.getByRole("button", { name: "Duplicar" }).click();
    await expect(page).toHaveURL(/\/painel\/vagas\/[0-9a-f-]{36}\/editar\?vaga=copia$/);
    await expect(page.getByText("Cópia criada como rascunho.")).toBeVisible();
    await expect(page.getByLabel("Título da vaga")).toHaveValue(`${title} (cópia)`);

    // O admin geral vê quem fez cada coisa.
    await page.context().clearCookies();
    await loginToPanel(page, "GERAL");
    await page.goto(createdJobUrl);
    const history = page.getByRole("list", { name: "Histórico da vaga" });
    const expected = [
      "encerrou a vaga: vaga cancelada",
      "pausou a vaga",
      "retirou Carlos Eduardo Lima (Fictício) da vaga",
      "adicionou Carlos Eduardo Lima (Fictício)",
      "criou e publicou a vaga",
    ];
    await expect(history.getByRole("listitem")).toHaveCount(expected.length);
    for (const [index, sentence] of expected.entries()) {
      await expect(history.getByRole("listitem").nth(index)).toContainText(sentence);
      await expect(history.getByRole("listitem").nth(index)).toContainText("(responsável)");
    }
  });
});

test("RH da unidade 01 vê na ficha só os processos seletivos da própria unidade", async ({ page }) => {
  await loginToPanel(page, "RH_01A");
  const ana = await candidateIdByEmail(demoCandidateEmail(1)); // na vaga da U01 e na da U02
  await page.goto(`/painel/candidatos/${ana}`);
  const processes = page.getByRole("region", { name: "Processos seletivos" });
  await expect(processes.getByText("Operador(a) de caixa — turno da tarde (Fictício)")).toBeVisible();
  await expect(processes.getByText("Fiscal de loja (Fictício)")).toHaveCount(0);
});

test.describe("admin geral", () => {
  test.beforeEach(async ({ page }) => {
    await loginToPanel(page, "GERAL");
  });

  test("filtra vagas por unidade e situação", async ({ page }) => {
    await page.goto("/painel/vagas?unidade=04");
    await expect(jobsList(page).getByText("Açougueiro(a) (Fictício)")).toBeVisible();
    await expect(page.getByText("Operador(a) de caixa — turno da tarde (Fictício)")).toHaveCount(0);

    await page.goto("/painel/vagas?situacao=encerrada");
    await expect(jobsList(page).getByText("Fiscal de loja (Fictício)")).toBeVisible();
    await expect(page.getByText("Açougueiro(a) (Fictício)")).toHaveCount(0);
  });

  test("vaga encerrada mostra o motivo e não oferece edição", async ({ page }) => {
    await page.goto(`/painel/vagas/${await jobIdByTitle("Fiscal de loja (Fictício)")}`);
    await expect(page.getByText("Vaga preenchida.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Editar" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Retirar" })).toHaveCount(0);
  });

  test("gerencia a lista de cargos", async ({ page }) => {
    await page.goto("/painel/vagas/cargos");
    await expect(page.getByRole("heading", { level: 1, name: "Cargos" })).toBeVisible();
    await expect(page.getByText("Operador(a) de caixa", { exact: true })).toBeVisible();
  });
});

test("RH não abre a gestão de cargos", async ({ page }) => {
  await loginToPanel(page, "RH_01A");
  await page.goto("/painel/vagas/cargos");
  await expect(page).toHaveURL(/\/painel\/unidades\/01$/);
});
