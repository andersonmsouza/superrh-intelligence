import { expect, test } from "@playwright/test";

import { loginToPanel } from "./helpers";

/*
  Desempenho e cabeçalhos (Fase 10). Mede o tempo até o conteúdo principal das
  telas mais pesadas, com o build de produção e o banco em São Paulo. O limite é
  folgado (a meta de uso é abaixo de 2 s); serve para pegar uma regressão grande.
*/
const LIMIT_MS = 5000;

test("telas principais carregam dentro do limite", async ({ page }) => {
  await loginToPanel(page, "GERAL");
  const times: string[] = [];
  for (const path of [
    "/painel",
    "/painel/vagas",
    "/painel/candidatos",
    "/painel/indicadores",
    "/painel/indicadores?periodo=tudo",
    "/painel/recebimentos",
    "/painel/usuarios",
  ]) {
    const start = Date.now();
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("load");
    const elapsed = Date.now() - start;
    times.push(`${path}: ${elapsed} ms`);
    expect(elapsed, path).toBeLessThan(LIMIT_MS);
  }
  console.log(`Tempos (admin geral):\n  ${times.join("\n  ")}`);
});

test("respostas trazem os cabeçalhos de segurança", async ({ request }) => {
  const response = await request.get("/entrar");
  const headers = response.headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["x-powered-by"]).toBeUndefined();
});
