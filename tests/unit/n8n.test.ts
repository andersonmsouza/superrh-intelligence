import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { gerarFluxo } from "../../automacoes/n8n/gerar-fluxo.mjs";

type Envio = { canal: string; id_externo: string; remetente: string | null; assunto: string | null; recebido_em: string | null; texto?: string | null; anexos: unknown[] };
const montarEnvio = new Function(
  `${readFileSync("automacoes/n8n/montar-envio.js", "utf8")}; return montarEnvio;`,
)() as (email: Record<string, unknown>, anexos: unknown[]) => Envio;

describe("fluxo do n8n (D-51)", () => {
  it("monta o envio a partir do e-mail lido pelo IMAP", () => {
    const envio = montarEnvio(
      {
        messageId: " <abc@mail.example.com> ",
        from: { text: "Maria (Fictício) <maria@example.com>", value: [{ address: "maria@example.com" }] },
        subject: "Currículo",
        date: "2026-12-13T13:00:00.000Z",
        text: "Segue meu currículo.",
      },
      [{ nome: "cv.pdf", conteudo_base64: "JVBERi0=" }],
    );
    expect(envio).toEqual({
      canal: "email",
      id_externo: "<abc@mail.example.com>",
      remetente: "Maria (Fictício) <maria@example.com>",
      assunto: "Currículo",
      recebido_em: "2026-12-13T13:00:00.000Z",
      texto: "Segue meu currículo.",
      anexos: [{ nome: "cv.pdf", conteudo_base64: "JVBERi0=" }],
    });
  });

  it("sem Message-ID usa um identificador estável e aceita data inválida", () => {
    const email = { from: "joao@example.com", subject: "Oi", date: "não é data" };
    const primeiro = montarEnvio(email, []);
    expect(primeiro.id_externo).toBe("sem-id:joao@example.com|Oi|");
    expect(primeiro.recebido_em).toBeNull();
    expect(montarEnvio(email, []).id_externo).toBe(primeiro.id_externo);
  });

  it("o arquivo importável está em dia com montar-envio.js", () => {
    const salvo = JSON.parse(readFileSync("automacoes/n8n/recebimento-email.json", "utf8"));
    expect(salvo).toEqual(gerarFluxo());
    const [imap, , http] = salvo.nodes;
    expect(imap.type).toBe("n8n-nodes-base.emailReadImap");
    expect(http.parameters.url).toBe("http://127.0.0.1:8000/recebimentos/json");
    expect(JSON.stringify(salvo)).not.toMatch(/Bearer [A-Za-z0-9]/); // nenhum token no repositório
  });
});
