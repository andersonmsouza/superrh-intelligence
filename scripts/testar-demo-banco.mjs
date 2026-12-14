#!/usr/bin/env node
/**
 * Testa o modo demonstração (D-65 a D-67) no superrh-dev SEM ligá-lo de verdade:
 * monta o conjunto fictício (lib/demo/dataset.ts), gera um teste pgTAP que, dentro
 * de uma transação, marca o banco como demonstração, restaura, confere os dados e
 * os bloqueios, e termina desfazendo tudo (scripts/pgtap-remoto.mjs).
 *
 * O SQL gerado fica em <pasta temporária>/superrh-demonstracao_test.sql e é
 * sobrescrito a cada execução.
 *
 * Uso: SUPABASE_YES=1 node scripts/testar-demo-banco.mjs
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { buildDemoDataset, demoEmail, demoId, demoPersonas } from "../lib/demo/dataset.ts";

const require = createRequire(import.meta.url);
const { createClient } = require("@supabase/supabase-js");

const DEV_REF = "omlahripqjjqsufmzfcy";
const env = Object.fromEntries(
  (existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "")
    .split("\n")
    .filter((line) => /^[A-Z_][A-Z0-9_]*=/.test(line))
    .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1).trim()]),
);
if (!env.NEXT_PUBLIC_SUPABASE_URL?.includes(DEV_REF) || !env.SUPABASE_SECRET_KEY) {
  console.error("Este teste só roda no superrh-dev, com .env.local.");
  process.exit(2);
}
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

const read = async (query) => {
  const { data, error } = await query;
  if (error) throw error;
  return data;
};
const [units, regions, positions, stages] = await Promise.all([
  read(admin.from("units").select("id, code")),
  read(admin.from("regions").select("id, name")),
  read(admin.from("job_positions").select("id, name")),
  read(admin.from("recruitment_stages").select("id, name").is("unit_id", null)),
]);

// Contas fictícias só dentro da transação do teste.
const users = Object.fromEntries(
  demoPersonas.map((p, i) => [p.key, `00000000-0000-4000-a000-0000000de${String(i).padStart(3, "0")}`]),
);
const ctx = {
  now: new Date(),
  users,
  units: Object.fromEntries(units.map((u) => [u.code, u.id])),
  regions: Object.fromEntries(regions.map((r) => [r.name, r.id])),
  positions: Object.fromEntries(positions.map((p) => [p.name, p.id])),
  stages: Object.fromEntries(stages.map((s) => [s.name, s.id])),
};
const data = buildDemoDataset(ctx);
const json = JSON.stringify(data);
if (json.includes("$json$")) throw new Error("Conjunto com marcador reservado.");

const claims = (key) => `select set_config('request.jwt.claims', '{"sub":"${users[key]}","role":"authenticated"}', true);`;
const u01 = ctx.units["01"];
const firstJob = data.jobs[0];
const caixaApps = data.applications.filter((a) => a.job_id === firstJob.id).length;
const u01Jobs = new Set(data.jobs.filter((j) => j.unit_id === u01).map((j) => j.id));
const u01Apps = data.applications.filter((a) => u01Jobs.has(a.job_id)).length;
const u04Candidates = new Set(
  data.candidate_units.filter((cu) => cu.unit_id === ctx.units["04"]).map((cu) => cu.candidate_id),
).size;
const newApp = `(select id from public.job_applications where job_id = '${firstJob.id}' and candidate_id = '${demoId("candidate", 16)}')`;

const lines = [
  "begin;",
  "select plan(20);",
  `insert into auth.users (id, email) values ${demoPersonas.map((p) => `('${users[p.key]}', 'teste.${demoEmail(p.key)}')`).join(", ")};`,
  `select throws_ok($$ select public.demo_restore('{}'::jsonb) $$, '42501', null, 'Fora da demonstração, a restauração se recusa');`,
  `select ok(not public.demo_mode(), 'superrh-dev não está marcado como demonstração');`,
  // A API do Supabase carrega a extensão pg-safeupdate, que recusa DELETE/UPDATE sem
  // WHERE (e não pode ser carregada neste teste): confere a definição da função.
  `select ok(pg_get_functiondef('public.demo_restore(jsonb)'::regprocedure) !~* '(delete from|update)\\s+[a-z_.]+\\s*;', 'Restauração sem DELETE/UPDATE sem WHERE (pg-safeupdate)');`,
  "insert into private.settings (key, value) values ('modo_demonstracao', 'sim');",
  `select lives_ok($$ select public.demo_restore($json$${json}$json$::jsonb) $$, 'Restaura o conjunto fictício');`,
  `select is((select count(*)::int from public.candidates), ${data.candidates.length}, 'Só os candidatos fictícios');`,
  `select is((select count(*)::int from public.jobs), ${data.jobs.length}, 'Só as vagas fictícias');`,
  `select is((select count(*)::int from public.ai_jobs where status = 'concluido'), ${data.analyses.length}, 'Fila da IA concluída para cada análise pronta');`,
  `select is((select count(*)::int from public.units where name like 'Samambaia I%'), 3, 'Lojas com nomes genéricos (D-66)');`,
  "set local role authenticated;",
  claims("rh01"),
  `select is((public.recruitment_metrics(private.current_unit_id(), null) ->> 'candidaturas')::int, ${u01Apps}, 'Indicadores da Unidade 01 com os dados fictícios');`,
  `select is((select count(*)::int from public.job_applications where job_id = '${firstJob.id}'), ${caixaApps}, 'RH da Unidade 01 vê o funil da vaga');`,
  `select throws_ok($$ insert into public.candidates (full_name) values ('Pessoa Real') $$, '42501', null, 'Bloqueado: cadastro de candidato');`,
  `select throws_ok($$ insert into storage.objects (bucket_id, name) values ('curriculos', '${demoId("candidate", 1)}/real.pdf') $$, '42501', null, 'Bloqueado: envio de arquivo');`,
  `select lives_ok($$ select public.move_application('${data.applications[0].id}', '${ctx.stages.Aprovado}') $$, 'Liberado: mover no funil');`,
  `select lives_ok($$ insert into public.job_applications (job_id, candidate_id, unit_id, created_by) values ('${firstJob.id}', '${demoId("candidate", 16)}', '${u01}', '${users.rh01}') $$, 'Liberado: incluir candidato na vaga');`,
  `select is((select status::text from public.ai_jobs where application_id = ${newApp}), 'erro', 'IA desligada: pedido registrado com aviso (D-60)');`,
  // O admin geral normalmente pode: na demonstração, o banco recusa.
  claims("geral"),
  `select throws_ok($$ update public.profiles set full_name = 'Outro nome' where id = '${users.rh01}' $$, '42501', null, 'Bloqueado: alterar usuário (admin geral)');`,
  `select throws_ok($$ update public.recruitment_stages set name = 'Outra' where unit_id is null and name = 'Triagem' $$, '42501', null, 'Bloqueado: etapa padrão (admin geral)');`,
  `select throws_ok($$ update public.units set name = 'Outra' where code = '01' $$, '42501', null, 'Bloqueado: unidades (admin geral)');`,
  claims("rh04"),
  `select is((select count(*)::int from public.candidates), ${u04Candidates}, 'RH da Unidade 04 vê só os candidatos da unidade');`,
  `select is((select count(*)::int from public.job_applications where unit_id = '${u01}'), 0, 'RH da Unidade 04 não vê candidaturas da Unidade 01');`,
  "select * from finish();",
  "rollback;",
];

const file = join(tmpdir(), "superrh-demonstracao_test.sql");
writeFileSync(file, `${lines.join("\n")}\n`);
const run = spawnSync(process.execPath, ["scripts/pgtap-remoto.mjs", file, "--executar", DEV_REF], {
  stdio: "inherit",
  env: process.env,
});
process.exit(run.status ?? 1);
