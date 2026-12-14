// Liga o n8n local (D-51) com o Node 24 portátil, fora do projeto e do OneDrive.
// O n8n 2.x ainda não instala no Node 26 (o conector Kafka não tem binário para ele),
// por isso usa um Node 24 próprio, sem mudar o Node do sistema.
// Instalação (uma vez): ver automacoes/README.md.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";

const base = process.env.SUPERRH_FERRAMENTAS ?? join(homedir(), ".superrh-tools");
const pastaNode = join(base, "node24");
const node = join(pastaNode, process.platform === "win32" ? "node.exe" : "bin/node");
const n8n = join(base, "n8n", "node_modules", "n8n", "bin", "n8n");

for (const [nome, caminho] of [["Node 24", node], ["n8n", n8n]]) {
  if (!existsSync(caminho)) {
    console.error(`${nome} não encontrado em ${caminho}. Veja "n8n no computador" em automacoes/README.md.`);
    process.exit(1);
  }
}

const filho = spawn(node, [n8n, ...process.argv.slice(2)], {
  stdio: "inherit",
  env: {
    ...process.env,
    PATH: `${pastaNode}${delimiter}${process.env.PATH ?? ""}`,
    // Sem estatísticas de uso nem questionário de perfil.
    N8N_DIAGNOSTICS_ENABLED: "false",
    N8N_PERSONALIZATION_ENABLED: "false",
    N8N_VERSION_NOTIFICATIONS_ENABLED: "false",
  },
});
filho.on("exit", (codigo) => process.exit(codigo ?? 0));
