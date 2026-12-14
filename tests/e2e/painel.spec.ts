import { expect, test } from "@playwright/test";

import { login, loginToPanel } from "./helpers";

/*
  Interface e permissões do painel (Fase 4), com usuários FICTÍCIOS.
  As permissões verdadeiras estão no banco (RLS, testado com pgTAP); aqui se
  confere que cada perfil vê a tela certa e que endereços proibidos não abrem.
*/

const nav = (page: import("@playwright/test").Page) => page.getByRole("navigation", { name: "Painel" });

test.describe("sem login", () => {
  test("o painel e as unidades levam ao login", async ({ page }) => {
    for (const path of ["/painel", "/painel/unidades/01", "/painel/usuarios"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/entrar$/);
    }
  });

  test("acesso desativado não entra", async ({ page }) => {
    await login(page, "RH_02X");
    await expect(page.getByText("Seu acesso está desativado.")).toBeVisible();
    await expect(page).toHaveURL(/\/entrar$/);
  });
});

test.describe("administrador geral", () => {
  test.beforeEach(async ({ page }) => {
    await loginToPanel(page, "GERAL");
  });

  test("visão geral mostra as seis unidades e o menu completo", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1, name: "Olá, Helena." })).toBeVisible();
    await expect(nav(page).getByRole("link")).toHaveText(["Visão geral", "Vagas", "Candidatos", "Recebimentos", "Indicadores", "Unidades", "Regiões", "Usuários"]);
    await expect(nav(page).getByRole("link", { name: "Visão geral" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("link", { name: /Abrir a unidade/ })).toHaveCount(6);
    // Unidade 05 não tem responsável nos dados fictícios.
    await expect(page.getByRole("link", { name: /Ceilândia Norte/ }).getByText("Sem responsável")).toBeVisible();
  });

  test("abre qualquer unidade e vê a equipe dela", async ({ page }) => {
    await page.goto("/painel/unidades/04");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Unidade 04 · Ceilândia Sul/);
    await expect(page.getByText("Sandra Oliveira (Fictício)")).toBeVisible();
    await expect(page.getByText("Conceição Alves (Fictício)")).toBeVisible();
    await expect(nav(page).getByRole("link", { name: "Unidades" })).toHaveAttribute("aria-current", "page");
  });

  test("gestão de unidades valida o nome sem alterar nada", async ({ page }) => {
    await page.goto("/painel/unidades");
    await expect(page.getByRole("heading", { level: 1, name: "Unidades" })).toBeVisible();
    const card = page.getByRole("listitem").filter({ hasText: "Samambaia I" });
    await card.getByText("Editar nome e localização").click();
    await card.getByLabel("Nome").fill("ab");
    await card.getByRole("button", { name: "Salvar" }).click();
    await expect(card.getByText("Informe um nome entre 3 e 80 caracteres.")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Samambaia I").first()).toBeVisible();
  });

  test("filtra usuários por unidade, situação e busca sem acento", async ({ page }) => {
    await page.goto("/painel/usuarios?unidade=02&situacao=desativados");
    await expect(page.getByText("Carla Mendonça (Fictício)")).toBeVisible();
    await expect(page.getByText("Diego Martins (Fictício)")).toHaveCount(0);

    await page.goto("/painel/usuarios");
    await page.getByLabel("Buscar por nome ou e-mail").fill("conceicao");
    await page.getByRole("button", { name: "Filtrar" }).click();
    await expect(page).toHaveURL(/busca=conceicao/);
    const people = page.getByRole("region", { name: "Pessoas" }).getByRole("listitem");
    await expect(people).toHaveCount(1);
    await expect(people.first()).toContainText("Conceição Alves (Fictício)");
  });

  test("endereço inexistente mostra 404", async ({ page }) => {
    await page.goto("/painel/unidades/99");
    await expect(page.getByRole("heading", { name: "Página não encontrada." })).toBeVisible();
  });
});

test.describe("responsável da unidade 01", () => {
  test.beforeEach(async ({ page }) => {
    await loginToPanel(page, "RESP_01");
  });

  test("entra direto na própria unidade, com menu reduzido", async ({ page }) => {
    await expect(page).toHaveURL(/\/painel\/unidades\/01$/);
    await expect(nav(page).getByRole("link")).toHaveText(["Minha unidade", "Vagas", "Candidatos", "Indicadores", "Equipe"]);
    await expect(page.getByText("Juliana Castro (Fictício)")).toBeVisible();
  });

  test("não abre outra unidade nem a gestão de unidades", async ({ page }) => {
    await page.goto("/painel/unidades/04");
    await expect(page.getByRole("heading", { name: "Página não encontrada." })).toBeVisible();
    await expect(page.getByText("Sandra Oliveira (Fictício)")).toHaveCount(0);

    await page.goto("/painel/unidades");
    await expect(page).toHaveURL(/\/painel\/unidades\/01$/);
  });

  test("vê só a equipe da própria unidade e desativa com confirmação", async ({ page }) => {
    await page.goto("/painel/usuarios");
    await expect(page.getByText("Sandra Oliveira (Fictício)")).toHaveCount(0);

    const row = page.getByRole("listitem").filter({ hasText: "Rafael Nunes (Fictício)" });
    await row.getByRole("button", { name: "Desativar acesso" }).click();
    const dialog = page.getByRole("dialog", { name: "Desativar acesso?" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(dialog).toBeHidden();
    await expect(row.getByText("Desativado", { exact: true })).toHaveCount(0);

    await row.getByRole("button", { name: "Desativar acesso" }).click();
    await dialog.getByRole("button", { name: "Desativar acesso" }).click();
    await expect(row.getByText("Desativado", { exact: true })).toBeVisible();

    // Devolve o estado original.
    await row.getByRole("button", { name: "Reativar acesso" }).click();
    await expect(row.getByText("Usuário reativado.")).toBeVisible();
  });
});

test.describe("RH da unidade 01", () => {
  test.beforeEach(async ({ page }) => {
    await loginToPanel(page, "RH_01A");
  });

  test("vê a própria unidade sem a equipe e sem gestão", async ({ page }) => {
    await expect(page).toHaveURL(/\/painel\/unidades\/01$/);
    await expect(nav(page).getByRole("link")).toHaveText(["Minha unidade", "Vagas", "Candidatos", "Indicadores"]);
    await expect(page.getByRole("heading", { name: "Equipe" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Vagas" })).toBeVisible();
  });

  test("não abre usuários nem outras unidades", async ({ page }) => {
    await page.goto("/painel/usuarios");
    await expect(page).toHaveURL(/\/painel\/unidades\/01$/);
    await page.goto("/painel/unidades/02");
    await expect(page.getByRole("heading", { name: "Página não encontrada." })).toBeVisible();
  });
});
