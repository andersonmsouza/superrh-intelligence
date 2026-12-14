import { expect, test } from "@playwright/test";

import { candidateIdByEmail, demoCandidateEmail, seedAiCandidate } from "./dados";
import { loginToPanel } from "./helpers";

/* Painel em tela de celular (projeto "celular" do playwright.config.ts). */

test("menu recolhível abre, navega e fecha", async ({ page }) => {
  await loginToPanel(page, "GERAL");

  const menuButton = page.getByRole("button", { name: "Menu" });
  await expect(menuButton).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("navigation", { name: "Painel" })).toBeHidden();

  await menuButton.click();
  await expect(menuButton).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("navigation", { name: "Painel" }).getByRole("link", { name: "Unidades" }).click();

  await expect(page).toHaveURL(/\/painel\/unidades$/);
  await expect(menuButton).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("heading", { level: 1, name: "Unidades" })).toBeVisible();
});

test("a página não rola na horizontal", async ({ page }) => {
  await loginToPanel(page, "GERAL");
  // Ficha com e-mail longo, sem espaços: não pode estourar a largura.
  const sheet = `/painel/candidatos/${await candidateIdByEmail(demoCandidateEmail(1))}`;
  for (const path of ["/painel", "/painel/unidades", "/painel/unidades/06", "/painel/usuarios", "/painel/candidatos", "/painel/regioes", "/painel/vagas", "/painel/vagas/nova", "/painel/recebimentos?ver=todos", sheet]) {
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `rolagem horizontal em ${path}`).toBeLessThanOrEqual(0);
  }
});

test("telas da IA não rolam na horizontal", async ({ page }) => {
  const seed = await seedAiCandidate();
  await loginToPanel(page, "GERAL");
  for (const path of [
    `/painel/candidatos/${seed.candidateId}`,
    `/painel/candidatos/${seed.candidateId}/perfil`,
    `/painel/vagas/${seed.jobId}`,
    `/painel/vagas/${seed.jobId}/candidaturas/${seed.applicationId}`,
    `/painel/vagas/${seed.jobId}/relatorio`,
    `/painel/candidatos/${seed.candidateId}/relatorio`,
    "/painel/indicadores",
    "/painel/vagas/etapas",
  ]) {
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `rolagem horizontal em ${path}`).toBeLessThanOrEqual(0);
  }
});
