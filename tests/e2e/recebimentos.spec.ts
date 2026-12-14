import { expect, test } from "@playwright/test";

import { seedInbound } from "./dados";
import { loginToPanel } from "./helpers";

/* Recebimento automático (Fase 8): a tela do admin geral com recebimentos FICTÍCIOS. */

let seed: Awaited<ReturnType<typeof seedInbound>>;
test.beforeAll(async () => {
  seed = await seedInbound();
});

test("admin geral vê o aviso, as pendências e marca uma como resolvida", async ({ page }) => {
  await loginToPanel(page, "GERAL");
  await expect(page.getByText(/currículos? recebidos? precisa/)).toBeVisible();
  await page.getByRole("link", { name: "Ver recebimentos" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Recebimentos" })).toBeVisible();

  const list = page.getByRole("list", { name: "Recebimentos" });
  const noFile = list.getByRole("listitem").filter({ hasText: seed.subjectNoFile });
  await expect(noFile.getByText("Sem anexo", { exact: true })).toBeVisible();
  await expect(noFile.getByText(/Mensagem sem anexo: revisar manualmente/)).toBeVisible();

  const rejected = list.getByRole("listitem").filter({ hasText: seed.fileName });
  await expect(rejected.getByText("Arquivo não aceito")).toBeVisible();
  await expect(rejected.getByText(/Formato não aceito/)).toBeVisible();
  await rejected.getByRole("button", { name: /Marcar como resolvido/ }).click();
  await expect(list.getByRole("listitem").filter({ hasText: seed.fileName })).toHaveCount(0);

  await page.getByRole("link", { name: "Todos" }).click();
  const resolved = page.getByRole("list", { name: "Recebimentos" }).getByRole("listitem").filter({ hasText: seed.fileName });
  await expect(resolved.getByText("Resolvido", { exact: true })).toBeVisible();
  await expect(resolved.getByRole("button", { name: /Marcar como resolvido/ })).toHaveCount(0);
});

test("RH não abre os recebimentos nem vê o item no menu", async ({ page }) => {
  await loginToPanel(page, "RH_01A");
  await expect(page.getByRole("navigation", { name: "Painel" }).getByRole("link", { name: "Recebimentos" })).toHaveCount(0);
  await page.goto("/painel/recebimentos");
  await expect(page).not.toHaveURL(/\/painel\/recebimentos/);
});
