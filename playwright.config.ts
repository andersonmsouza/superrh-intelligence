import { defineConfig, devices } from "@playwright/test";

/**
 * Testes de interface e permissões (P-09, D-35), contra o superrh-dev com os
 * usuários FICTÍCIOS de scripts/dados-ficticios.mjs.
 *
 * Usa o Google Chrome já instalado (channel "chrome"): nenhum navegador é baixado.
 * Sobe `next start` na porta 3100 para não conflitar com o `next dev` na 3000.
 * Rode com `npm run test:e2e` (faz o build antes).
 */
const PORT = 3100;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  // Um por vez: evita o limite de logins do Supabase e conflitos entre testes que alteram dados.
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: "chrome",
    locale: "pt-BR",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chrome" }, testIgnore: /celular/ },
    { name: "celular", use: { ...devices["Pixel 7"], channel: "chrome" }, testMatch: /celular/ },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/entrar`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
