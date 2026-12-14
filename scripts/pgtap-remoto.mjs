#!/usr/bin/env node
/**
 * Converte um teste pgTAP de supabase/tests/ em um bloco DO do PostgreSQL,
 * para rodar no projeto remoto sem Docker (D-20).
 *
 * Por que existe: `supabase test db` (inclusive com --remote) executa o pg_prove
 * dentro de um contêiner e exige Docker ou Podman.
 *
 * Como funciona:
 * - executa os mesmos comandos do arquivo de teste dentro de um único bloco DO;
 * - avalia as asserções suportadas (is, ok, throws_ok, lives_ok);
 * - termina SEMPRE com RAISE EXCEPTION contendo o resumo e as falhas, o que garante
 *   que o PostgreSQL desfaça tudo o que o teste gravou.
 *
 * Uso:
 *   node scripts/pgtap-remoto.mjs <teste.sql>                  imprime o SQL gerado
 *   node scripts/pgtap-remoto.mjs <teste.sql> --executar <ref> roda no projeto <ref>
 *
 * A execução remota é uma escrita (desfeita) em banco hospedado: o CLI do Supabase
 * só a aceita com aprovação explícita (SUPABASE_YES=1 exportado pelo responsável).
 * Este script nunca passa --yes por conta própria.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const file = process.argv[2];
const runIndex = process.argv.indexOf("--executar");
const projectRef = runIndex > 0 ? process.argv[runIndex + 1] : null;
if (!file || (runIndex > 0 && !projectRef)) {
  console.error("Uso: node scripts/pgtap-remoto.mjs <teste.sql> [--executar <ref do projeto>]");
  process.exit(2);
}

/** Remove comentários de linha fora de strings. */
function stripComments(sql) {
  let out = "";
  let i = 0;
  let inSingle = false;
  let inDollar = false;
  while (i < sql.length) {
    if (!inSingle && sql.startsWith("$$", i)) {
      inDollar = !inDollar;
      out += "$$";
      i += 2;
      continue;
    }
    const ch = sql[i];
    if (!inDollar && ch === "'") inSingle = !inSingle;
    if (!inSingle && !inDollar && sql.startsWith("--", i)) {
      while (i < sql.length && sql[i] !== "\n") i++;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

/** Divide em comandos no ';' de nível superior (fora de '...' e $$...$$). */
function splitStatements(sql) {
  const stmts = [];
  let cur = "";
  let inSingle = false;
  let inDollar = false;
  for (let i = 0; i < sql.length; i++) {
    if (!inSingle && sql.startsWith("$$", i)) {
      inDollar = !inDollar;
      cur += "$$";
      i++;
      continue;
    }
    const ch = sql[i];
    if (!inDollar && ch === "'") inSingle = !inSingle;
    if (ch === ";" && !inSingle && !inDollar) {
      if (cur.trim()) stmts.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) stmts.push(cur.trim());
  return stmts;
}

/** Divide os argumentos de uma chamada em vírgulas de nível superior. */
function splitArgs(s) {
  const args = [];
  let cur = "";
  let depth = 0;
  let inSingle = false;
  let inDollar = false;
  for (let i = 0; i < s.length; i++) {
    if (!inSingle && s.startsWith("$$", i)) {
      inDollar = !inDollar;
      cur += "$$";
      i++;
      continue;
    }
    const ch = s[i];
    if (!inDollar && ch === "'") inSingle = !inSingle;
    if (!inSingle && !inDollar) {
      if (ch === "(") depth++;
      if (ch === ")") depth--;
      if (ch === "," && depth === 0) {
        args.push(cur.trim());
        cur = "";
        continue;
      }
    }
    cur += ch;
  }
  if (cur.trim()) args.push(cur.trim());
  return args;
}

/** $$texto$$ → literal SQL com aspas simples. */
function dollarToLiteral(arg) {
  const m = arg.match(/^\$\$([\s\S]*)\$\$$/);
  if (!m) return arg;
  return "'" + m[1].trim().replace(/'/g, "''") + "'";
}

const pass = (desc) => `res := res || format('ok %s - %s', n, ${desc});`;
const fail = (desc, extra) =>
  `res := res || format('not ok %s - %s  [%s]', n, ${desc}, ${extra}); falhas := falhas + 1;`;

const body = [];
let planned = null;

for (const stmt of splitStatements(stripComments(readFileSync(file, "utf8")))) {
  const lower = stmt.toLowerCase();
  if (lower === "begin" || lower === "rollback" || lower.startsWith("select * from finish")) continue;

  const call = stmt.match(/^select\s+(plan|is|ok|throws_ok|lives_ok)\s*\(([\s\S]*)\)$/i);
  if (call) {
    const fn = call[1].toLowerCase();
    const args = splitArgs(call[2]);
    if (fn === "plan") {
      planned = Number(args[0]);
      continue;
    }
    body.push("n := n + 1;");
    if (fn === "is") {
      const [have, want, desc] = args;
      body.push(
        `if (${have}) is not distinct from (${want}) then ${pass(desc)}`,
        `else ${fail(desc, `'obtido: ' || coalesce((${have})::text, 'NULL') || ', esperado: ' || coalesce((${want})::text, 'NULL')`)} end if;`,
      );
    } else if (fn === "ok") {
      const [cond, desc] = args;
      body.push(`if coalesce((${cond}), false) then ${pass(desc)} else ${fail(desc, "'falso'")} end if;`);
    } else if (fn === "throws_ok") {
      const [sql, code, , desc] = args;
      body.push(
        "begin",
        `  execute ${dollarToLiteral(sql)};`,
        `  ${fail(desc, "'não lançou erro'")}`,
        "exception when others then",
        `  if sqlstate = ${code} then ${pass(desc)}`,
        `  else ${fail(desc, "'erro ' || sqlstate || ': ' || sqlerrm")} end if;`,
        "end;",
      );
    } else if (fn === "lives_ok") {
      const [sql, desc] = args;
      body.push(
        "begin",
        `  execute ${dollarToLiteral(sql)};`,
        `  ${pass(desc)}`,
        "exception when others then",
        `  ${fail(desc, "'erro ' || sqlstate || ': ' || sqlerrm")}`,
        "end;",
      );
    }
    continue;
  }

  // set_config(...) em SELECT vira PERFORM; os demais comandos são executados como estão.
  if (/^select\s+set_config\s*\(/i.test(stmt)) {
    body.push(stmt.replace(/^select/i, "perform") + ";");
  } else {
    body.push(stmt + ";");
  }
}

if (planned === null) {
  console.error("O arquivo não chama plan(n).");
  process.exit(2);
}

const indent = (l) => "  " + l.replace(/\n/g, "\n  ");
const sql = `-- Gerado por scripts/pgtap-remoto.mjs a partir de ${file}
-- Termina sempre com erro proposital: o PostgreSQL desfaz tudo o que foi gravado.
do $runner$
declare
  n int := 0;
  falhas int := 0;
  res text[] := array['1..${planned}'];
begin
${body.map(indent).join("\n")}
  reset role;
  if n <> ${planned} then
    res := res || format('# Bad plan: planejados %s, executados %s', ${planned}, n);
    falhas := falhas + 1;
  end if;
  -- Resumo primeiro e só as falhas: a API remota corta mensagens longas.
  raise exception E'RELATORIO_PGTAP %\\n%',
    case when falhas = 0 then format('PASSOU %s de %s', n, n) else format('FALHOU %s de %s', falhas, n) end,
    coalesce(array_to_string(array(select x from unnest(res) x where x like 'not ok%' or x like '# %'), E'\\n'), '');
end
$runner$;
`;

if (!projectRef) {
  process.stdout.write(sql);
  process.exit(0);
}

// Execução: grava o SQL em pasta temporária, roda pelo CLI e interpreta o relatório.
const dir = mkdtempSync(join(tmpdir(), "pgtap-"));
const sqlFile = resolve(dir, "teste.sql");
writeFileSync(sqlFile, sql, "utf8");
const run = spawnSync("npx", ["supabase", "db", "query", `--remote=${projectRef}`, "--file", sqlFile], {
  encoding: "utf8",
  shell: process.platform === "win32",
});
rmSync(dir, { recursive: true, force: true });

const output = `${run.stdout ?? ""}${run.stderr ?? ""}`.replace(/\\+n/g, "\n");
const match = output.match(/RELATORIO_PGTAP (PASSOU|FALHOU)[^\n]*((?:\n(?:not ok|# )[^\n]*)*)/);
if (!match) {
  console.error("Os testes não rodaram. Saída do CLI:\n" + output.trim());
  process.exit(1);
}
console.log(match[0].replace("RELATORIO_PGTAP ", `${file}: `));
process.exit(match[1] === "PASSOU" ? 0 : 1);
