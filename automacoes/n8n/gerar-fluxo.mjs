#!/usr/bin/env node
/**
 * Gera automacoes/n8n/recebimento-email.json (fluxo para importar no n8n) a partir de
 * montar-envio.js. Rode depois de mudar montar-envio.js:  node automacoes/n8n/gerar-fluxo.mjs
 * O teste tests/unit/n8n.test.ts confere que o fluxo está em dia.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const pasta = dirname(fileURLToPath(import.meta.url));

export function gerarFluxo() {
  const funcao = readFileSync(join(pasta, "montar-envio.js"), "utf8").trim();
  const codigo = `// Gerado de automacoes/n8n/montar-envio.js por gerar-fluxo.mjs: não edite aqui.
${funcao}

const itens = $input.all();
const saida = [];
for (let i = 0; i < itens.length; i++) {
  const anexos = [];
  for (const [campo, arquivo] of Object.entries(itens[i].binary ?? {})) {
    const dados = await this.helpers.getBinaryDataBuffer(i, campo);
    anexos.push({ nome: arquivo.fileName ?? campo, conteudo_base64: dados.toString("base64") });
  }
  saida.push({ json: montarEnvio(itens[i].json, anexos) });
}
return saida;
`;
  return {
    name: "SuperRH — recebimento de currículos por e-mail (teste)",
    nodes: [
      {
        parameters: { mailbox: "INBOX", postProcessAction: "read", format: "resolved", downloadAttachments: true, options: {} },
        name: "E-mail de teste (IMAP)",
        type: "n8n-nodes-base.emailReadImap",
        typeVersion: 2,
        position: [0, 0],
        credentials: { imap: { name: "Gmail de teste do SuperRH" } },
      },
      {
        parameters: { jsCode: codigo },
        name: "Montar envio",
        type: "n8n-nodes-base.code",
        typeVersion: 2,
        position: [260, 0],
      },
      {
        parameters: {
          method: "POST",
          url: "http://127.0.0.1:8000/recebimentos/json",
          authentication: "genericCredentialType",
          genericAuthType: "httpHeaderAuth",
          sendBody: true,
          specifyBody: "json",
          jsonBody: "={{ JSON.stringify($json) }}",
          options: { timeout: 120000 },
        },
        name: "Entregar ao SuperRH",
        type: "n8n-nodes-base.httpRequest",
        typeVersion: 4.2,
        position: [520, 0],
        retryOnFail: true,
        maxTries: 3,
        waitBetweenTries: 5000,
        credentials: { httpHeaderAuth: { name: "SuperRH recebimento" } },
      },
    ],
    connections: {
      "E-mail de teste (IMAP)": { main: [[{ node: "Montar envio", type: "main", index: 0 }]] },
      "Montar envio": { main: [[{ node: "Entregar ao SuperRH", type: "main", index: 0 }]] },
    },
    settings: { executionOrder: "v1" },
    active: false,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  writeFileSync(join(pasta, "recebimento-email.json"), JSON.stringify(gerarFluxo(), null, 2) + "\n", "utf8");
  console.log("Fluxo gerado: automacoes/n8n/recebimento-email.json");
}
