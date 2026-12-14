#!/usr/bin/env node
/**
 * Roda todos os testes pgTAP de supabase/tests/ no projeto remoto, um arquivo por
 * vez, com scripts/pgtap-remoto.mjs. Sai com erro se qualquer arquivo falhar.
 *
 * Uso: SUPABASE_YES=1 node scripts/test-db.mjs <ref do projeto>
 */
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const projectRef = process.argv[2];
if (!projectRef) {
  console.error("Uso: node scripts/test-db.mjs <ref do projeto>");
  process.exit(2);
}

const testDir = join("supabase", "tests");
const files = readdirSync(testDir).filter((f) => f.endsWith(".sql")).sort();
let failed = 0;

for (const file of files) {
  const run = spawnSync(
    process.execPath,
    [join("scripts", "pgtap-remoto.mjs"), join(testDir, file), "--executar", projectRef],
    { stdio: "inherit" },
  );
  if (run.status !== 0) failed++;
}

console.log(failed === 0 ? `\nTodos os ${files.length} arquivos passaram.` : `\n${failed} de ${files.length} arquivos falharam.`);
process.exit(failed === 0 ? 0 : 1);
