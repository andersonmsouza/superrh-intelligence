import { expect, test, type Page } from "@playwright/test";

import { demoCandidateWithResume, seedRecruitmentJob } from "./dados";
import { login, loginToPanel, type DemoUser } from "./helpers";

/*
  Matriz de acessos (Fase 10, checklist de inconsistências): cada perfil contra
  as telas restritas, e um RH de outra unidade tentando abrir, pelo endereço,
  dados da U01. A interface nunca é a proteção: o que se confere aqui é o que o
  servidor e o banco devolvem.
*/

const restricted: { path: string; allowed: DemoUser[] }[] = [
  { path: "/painel/recebimentos", allowed: ["GERAL"] },
  { path: "/painel/regioes", allowed: ["GERAL"] },
  { path: "/painel/unidades", allowed: ["GERAL"] },
  { path: "/painel/vagas/cargos", allowed: ["GERAL"] },
  { path: "/painel/usuarios", allowed: ["GERAL", "RESP_01"] },
  { path: "/painel/vagas/etapas", allowed: ["GERAL", "RESP_01"] },
];

async function expectBlocked(page: Page, path: string) {
  await page.goto(path);
  // Quem não tem o papel é levado de volta ao painel (o responsável, à página da própria unidade).
  await expect(page, path).not.toHaveURL(new RegExp(`${path.replace(/\//g, "\\/")}$`));
}

/**
  Página sem acesso: o painel responde "não encontrada" (a mesma resposta para o
  que não existe). Com a página já em envio, o Next mantém o status 200 e marca
  a página como noindex; o que importa é que nenhum dado vai junto.
*/
async function expectNotFound(page: Page, path: string, secret: string) {
  const response = await page.goto(path);
  expect([200, 404], path).toContain(response?.status());
  await expect(page.getByRole("heading", { level: 1, name: "Página não encontrada." }), path).toBeVisible();
  expect(await page.content(), path).not.toContain(secret);
}

for (const user of ["GERAL", "RESP_01", "RH_01A"] as DemoUser[]) {
  test(`telas restritas para ${user}`, async ({ page }) => {
    await loginToPanel(page, user);
    for (const { path, allowed } of restricted) {
      if (allowed.includes(user)) {
        const response = await page.goto(path);
        expect(response?.status(), path).toBe(200);
        await expect(page, path).toHaveURL(new RegExp(path.replace(/\//g, "\\/")));
      } else {
        await expectBlocked(page, path);
      }
    }
  });
}

test("sem login: telas, arquivos e CSV levam ao login", async ({ page }) => {
  const seed = await demoCandidateWithResume(2);
  for (const path of [
    "/painel",
    "/painel/indicadores",
    `/painel/candidatos/${seed.candidateId}`,
    "/painel/indicadores/csv",
    `/painel/candidatos/${seed.candidateId}/curriculos/${seed.resumeId}`,
  ]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/entrar$/);
  }
});

test("usuário desativado não entra no painel", async ({ page }) => {
  await login(page, "RH_02X");
  await expect(page).not.toHaveURL(/\/painel\/?$/);
  const response = await page.goto("/painel/vagas");
  expect(page.url()).not.toMatch(/\/painel\/vagas$/);
  expect(response?.status()).not.toBe(500);
});

test("RH de outra unidade não abre dados da U01 pelo endereço", async ({ page }) => {
  const job = await seedRecruitmentJob();
  const carlos = await demoCandidateWithResume(2); // disponível para 01, 02 e 03; não para a 04
  await loginToPanel(page, "RH_04A");

  for (const path of [
    `/painel/vagas/${job.jobId}`,
    `/painel/vagas/${job.jobId}/editar`,
    `/painel/vagas/${job.jobId}/relatorio`,
    `/painel/vagas/${job.jobId}/candidaturas/${job.applicationId}`,
    `/painel/candidatos/${carlos.candidateId}`,
    `/painel/candidatos/${carlos.candidateId}/relatorio`,
    "/painel/unidades/01",
  ]) {
    await expectNotFound(page, path, path.includes("/vagas/") ? job.title : carlos.name);
  }

  // Arquivo do currículo e da caixa de entrada: nem a URL assinada é gerada.
  const file = await page.request.get(`/painel/candidatos/${carlos.candidateId}/curriculos/${carlos.resumeId}`, { maxRedirects: 0 });
  expect(file.status()).toBe(404);
  const inbox = await page.request.get(`/painel/recebimentos/${carlos.resumeId}/arquivo`, { maxRedirects: 0 });
  expect(inbox.status()).toBe(403);

  // Listas: a vaga e o candidato da U01 não aparecem.
  await page.goto("/painel/vagas?ver=todas");
  await expect(page.getByText(job.title)).toHaveCount(0);
  await page.goto(`/painel/candidatos?q=${encodeURIComponent("Carlos Eduardo")}`);
  await expect(page.getByText(carlos.name)).toHaveCount(0);

  // Indicadores: o parâmetro de unidade é ignorado para quem não é admin geral.
  await page.goto("/painel/indicadores?unidade=01");
  await expect(page.getByText(/Unidade 04|Ceilândia Sul/).first()).toBeVisible();
  const csv = await page.request.get("/painel/indicadores/csv?unidade=01");
  expect(await csv.text()).not.toMatch(/Samambaia I/);
});

test("responsável não gerencia a equipe de outra unidade", async ({ page }) => {
  await loginToPanel(page, "RESP_01");
  await page.goto("/painel/usuarios");
  await expect(page.getByText("Thiago Ramos (Fictício)")).toHaveCount(0);
  await expect(page.getByText("Juliana Castro (Fictício)").first()).toBeVisible();
});
