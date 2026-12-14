import { readFileSync } from "node:fs";

import { expect, type Page } from "@playwright/test";

/** Credenciais dos usuários FICTÍCIOS criados por scripts/dados-ficticios.mjs. */
function loadDemoEnv(): Record<string, string> {
  return Object.fromEntries(
    readFileSync(".env.demo.local", "utf8")
      .split("\n")
      .filter((line) => /^DEMO_[A-Z0-9_]+=/.test(line))
      .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1).trim()]),
  );
}

export type DemoUser = "GERAL" | "RESP_01" | "RH_01A" | "RH_01B" | "RH_02A" | "RH_02X" | "RESP_04" | "RH_04A";

export function demoUser(key: DemoUser) {
  const env = loadDemoEnv();
  const email = env[`DEMO_${key}_EMAIL`];
  const password = env[`DEMO_${key}_SENHA`];
  if (!email || !password) throw new Error(`Usuário fictício ${key} ausente em .env.demo.local.`);
  return { email, password };
}

/** Entra pela tela de login, como uma pessoa faria. */
export async function login(page: Page, key: DemoUser) {
  const { email, password } = demoUser(key);
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

/** Entra e espera chegar ao painel. */
export async function loginToPanel(page: Page, key: DemoUser) {
  await login(page, key);
  await expect(page).toHaveURL(/\/painel/);
}
