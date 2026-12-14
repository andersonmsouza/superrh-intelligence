import { expect, test } from "@playwright/test";

import { E2E_STAGE_PREFIX, seedRecruitmentJob } from "./dados";
import { loginToPanel } from "./helpers";

/*
  Recrutamento (Fase 9) numa vaga FICTÍCIA criada para o teste na U01, com o
  Carlos (fictício) em Triagem: mover, entrevistar, avaliar, reprovar com motivo,
  ver a linha do tempo e os indicadores. Etapas extras: só o responsável.
*/

let seed: Awaited<ReturnType<typeof seedRecruitmentJob>>;
test.beforeAll(async () => {
  seed = await seedRecruitmentJob();
});

test("RH move, entrevista, avalia e reprova com motivo", async ({ page }) => {
  await loginToPanel(page, "RH_01A");
  await page.goto(`/painel/vagas/${seed.jobId}`);
  const funnel = page.getByRole("list", { name: "Funil da vaga" });
  await expect(funnel.getByText("Triagem: 1")).toBeVisible();

  // Mover para Entrevista, pela lista da vaga.
  const triagem = page.getByRole("list", { name: "Candidatos em Triagem" });
  await triagem.getByRole("button", { name: `Mover para… ${seed.name}` }).click();
  await page.getByLabel(`Mover ${seed.name} para`).selectOption({ label: "Entrevista" });
  await page.getByRole("button", { name: "Mover", exact: true }).click();
  await expect(funnel.getByText("Entrevista: 1")).toBeVisible();

  // Página da candidatura: entrevista e avaliação.
  await page.getByRole("list", { name: "Candidatos em Entrevista" }).getByRole("link", { name: /Abrir candidatura/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: seed.name })).toBeVisible();

  await page.locator("summary", { hasText: "Registrar entrevista" }).click();
  await page.getByLabel("Marcada para (obrigatório)").fill("2030-01-15T10:00");
  await page.getByRole("button", { name: "Registrar entrevista" }).click();
  const interviews = page.getByRole("list", { name: "Entrevistas" });
  await expect(interviews.getByText("Marcada", { exact: true })).toBeVisible();
  await expect(interviews.getByText(/Marcada para 15\/01\/2030,? 10:00/)).toBeVisible();

  await page.getByLabel("Nota").selectOption({ label: "4 · Atende bem" });
  await page.getByLabel("Comentário").fill("Boa comunicação na conversa (fictício).");
  await page.getByRole("button", { name: "Registrar avaliação" }).click();
  await expect(page.getByRole("list", { name: "Avaliações" }).getByText("4 · Atende bem")).toBeVisible();

  // Reprovar pede motivo.
  await page.getByLabel(`Mover ${seed.name} para`).selectOption({ label: "Reprovado" });
  await expect(page.getByLabel("Motivo (obrigatório)")).toBeVisible();
  await page.getByLabel("Motivo (obrigatório)").fill("Sem disponibilidade aos domingos (fictício)");
  await page.getByRole("button", { name: "Mover", exact: true }).click();
  await expect(page.getByText(/Agora em\s*Reprovado/)).toBeVisible();

  const timeline = page.getByRole("list", { name: "Linha do tempo da candidatura" });
  await expect(timeline.getByText("Motivo: Sem disponibilidade aos domingos (fictício)")).toBeVisible();
  await expect(timeline.getByText(/moveu de Entrevista para Reprovado/)).toBeVisible();
  await expect(timeline.getByText(/avaliou com nota 4/)).toBeVisible();
});

test("indicadores da unidade, com CSV só de números", async ({ page }) => {
  await loginToPanel(page, "RH_01A");
  await page.getByRole("navigation", { name: "Painel" }).getByRole("link", { name: "Indicadores" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Indicadores de recrutamento" })).toBeVisible();
  await expect(page.getByText("Unidade 01", { exact: false }).first()).toBeVisible();
  await expect(page.getByLabel("Unidade", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("table", { name: "Funil de recrutamento por etapa" })).toBeVisible();

  const csv = await page.request.get("/painel/indicadores/csv?periodo=30");
  expect(csv.status()).toBe(200);
  expect(csv.headers()["content-type"]).toContain("text/csv");
  const text = await csv.text();
  expect(text).toContain("seção;indicador;valor");
  expect(text).not.toContain("Fictício)");
  expect(text).not.toContain("@");
});

test("responsável cria etapa extra; RH não abre a configuração", async ({ page, browser }) => {
  await loginToPanel(page, "RESP_01");
  await page.goto("/painel/vagas/etapas");
  await expect(page.getByRole("heading", { level: 1, name: "Etapas do funil" })).toBeVisible();
  await expect(page.getByLabel("Vale para")).toHaveCount(0);

  const name = `${E2E_STAGE_PREFIX} prática ${Date.now().toString(36)}`;
  await page.getByLabel("Nome da etapa").fill(name);
  await page.getByRole("button", { name: "Criar etapa" }).click();
  await expect(page.getByText(`Etapa “${name}” criada.`)).toBeVisible();

  // Nome de etapa padrão não pode ser repetido.
  await page.getByLabel("Nome da etapa").fill("Triagem");
  await page.getByRole("button", { name: "Criar etapa" }).click();
  await expect(page.getByText("Já existe uma etapa padrão com esse nome.")).toBeVisible();

  const rh = await browser.newPage();
  await loginToPanel(rh, "RH_01A");
  await rh.goto("/painel/vagas/etapas");
  await expect(rh).not.toHaveURL(/\/painel\/vagas\/etapas/);
  await rh.close();
});
