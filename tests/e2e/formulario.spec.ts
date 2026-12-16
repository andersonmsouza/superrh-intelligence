import { expect, test } from "@playwright/test";

/** Formulário público de envio de currículo (D-68). Só dados fictícios. */
test.describe("formulário de envio de currículo", () => {
  test("abre sem login, valida os campos e não envia sem a configuração", async ({ page }) => {
    await page.goto("/enviar-curriculo");
    await expect(page.getByRole("heading", { name: "Envie seu currículo" })).toBeVisible();

    await page.getByRole("button", { name: "Enviar currículo" }).click();
    await expect(page.getByText("Confira os campos destacados.")).toBeVisible();
    await expect(page.getByText("Informe seu nome completo.")).toBeVisible();
    await expect(page.getByText("Anexe seu currículo.")).toBeVisible();
    await expect(page.getByText("Para enviar, é preciso concordar")).toBeVisible();

    await page.getByLabel("Nome completo").fill("Pessoa de Teste (Fictício)");
    await page.getByLabel("Telefone (WhatsApp)").fill("(61) 90000-0000");
    await page.getByLabel("De onde você está enviando o currículo?").selectOption("Samambaia");
    await page.getByLabel("Currículo", { exact: true }).setInputFiles({
      name: "curriculo-ficticio.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n% currículo fictício\n%%EOF\n"),
    });
    await expect(page.getByText("curriculo-ficticio.pdf")).toBeVisible();
    await page.getByLabel(/Concordo que a rede use meus dados/).check();
    await page.getByRole("button", { name: "Enviar currículo" }).click();

    // Nos testes o envio por e-mail não está configurado: nada sai do computador.
    await expect(page.getByText("O envio de currículos pelo site ainda não está disponível.")).toBeVisible();
    await expect(page.getByLabel("Nome completo")).toHaveValue("Pessoa de Teste (Fictício)");
  });

  test("recusa arquivo com conteúdo diferente da extensão", async ({ page }) => {
    await page.goto("/enviar-curriculo");
    await page.getByLabel("Nome completo").fill("Pessoa de Teste (Fictício)");
    await page.getByLabel("Telefone (WhatsApp)").fill("(61) 90000-0000");
    await page.getByLabel("De onde você está enviando o currículo?").selectOption("Gama");
    await page.getByLabel("Currículo", { exact: true }).setInputFiles({ name: "falso.pdf", mimeType: "application/pdf", buffer: Buffer.from("MZ não é PDF") });
    await page.getByLabel(/Concordo que a rede use meus dados/).check();
    await page.getByRole("button", { name: "Enviar currículo" }).click();
    await expect(page.getByText("O conteúdo do arquivo não corresponde ao formato.")).toBeVisible();
  });
});
