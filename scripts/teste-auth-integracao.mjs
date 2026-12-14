#!/usr/bin/env node
/**
 * Teste de integração da Fase 3 contra o projeto superrh-dev (Auth + RLS reais).
 *
 * Cria usuários FICTÍCIOS (@example.com, domínio reservado) com a chave secreta,
 * entra com cada um usando a chave publishable (como o navegador faria) e tenta
 * acessos permitidos e indevidos. No final, apaga as contas criadas.
 *
 * Uso:
 *   node scripts/teste-auth-integracao.mjs            roda e apaga os usuários
 *   node scripts/teste-auth-integracao.mjs --manter   roda e mantém os usuários para
 *                                                     teste manual; grava as senhas em
 *                                                     .env.test.local (fora do Git)
 *   node scripts/teste-auth-integracao.mjs --limpar   apaga os usuários fictícios
 *
 * Observação: a auditoria é imutável. As criações e alterações destes usuários
 * fictícios ficam registradas em audit_logs do ambiente de desenvolvimento.
 */
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createClient } = require("@supabase/supabase-js");

function loadEnv(file) {
  if (!existsSync(file)) return {};
  return Object.fromEntries(
    readFileSync(file, "utf8")
      .split("\n")
      .filter((line) => /^[A-Z_][A-Z0-9_]*=/.test(line))
      .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1).trim()]),
  );
}

const env = { ...loadEnv(".env.local"), ...process.env };
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secretKey = env.SUPABASE_SECRET_KEY;
if (!url || !publishableKey || !secretKey?.startsWith("sb_secret_")) {
  console.error("Configure NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY e SUPABASE_SECRET_KEY em .env.local.");
  process.exit(2);
}

const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const admin = createClient(url, secretKey, options);
const newClient = () => createClient(url, publishableKey, options);

const PREFIX = "superrh.teste.ficticio";
const people = {
  geral: { email: `${PREFIX}.admin.geral@example.com`, name: "Admin Geral (Fictício)", role: "admin_geral", unit: null },
  admU1: { email: `${PREFIX}.admin.u01@example.com`, name: "Responsável U01 (Fictício)", role: "admin_unidade", unit: "01" },
  rhU1: { email: `${PREFIX}.rh.u01@example.com`, name: "RH U01 (Fictício)", role: "rh", unit: "01" },
  rhU4: { email: `${PREFIX}.rh.u04@example.com`, name: "RH U04 (Fictício)", role: "rh", unit: "04" },
};
const invitee = { email: `${PREFIX}.convidado.u01@example.com`, name: "Convidado U01 (Fictício)" };

async function cleanup() {
  const ours = [];
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    ours.push(...data.users.filter((user) => user.email?.startsWith(`${PREFIX}.`) && user.email.endsWith("@example.com")));
    if (data.users.length < 200) break;
  }
  for (const user of ours) {
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw error;
  }
  if (existsSync(".env.test.local")) rmSync(".env.test.local");
  return ours.length;
}

if (process.argv.includes("--limpar")) {
  console.log(`Usuários fictícios apagados: ${await cleanup()}`);
  process.exit(0);
}

const keep = process.argv.includes("--manter");
const results = [];
const check = (name, passed, detail = "") => {
  results.push(passed);
  console.log(`${passed ? "ok    " : "FALHA "} ${name}${detail ? `  [${detail}]` : ""}`);
};
const newPassword = () => `Ficticio${randomBytes(9).toString("base64url")}9a`;

let failedSetup = false;
try {
  await cleanup();

  const { data: units, error: unitsError } = await admin.from("units").select("id, code");
  if (unitsError) throw unitsError;
  const unitId = (code) => units.find((unit) => unit.code === code)?.id ?? null;

  // Usuários base: conta no Auth e perfil gravados com a chave secreta (como o
  // primeiro admin, que é criado fora do app).
  for (const person of Object.values(people)) {
    person.password = newPassword();
    const { data, error } = await admin.auth.admin.createUser({
      email: person.email,
      password: person.password,
      email_confirm: true,
    });
    if (error) throw error;
    person.id = data.user.id;
    const { error: profileError } = await admin.from("profiles").insert({
      id: person.id,
      email: person.email,
      full_name: person.name,
      role: person.role,
      unit_id: person.unit ? unitId(person.unit) : null,
    });
    if (profileError) throw profileError;
  }

  // Sessões reais, com a chave publishable.
  for (const person of Object.values(people)) {
    person.client = newClient();
    const { error } = await person.client.auth.signInWithPassword({ email: person.email, password: person.password });
    if (error) throw error;
  }
  const { geral, admU1, rhU1, rhU4 } = people;

  // 1. Visibilidade de perfis
  {
    const { data } = await rhU1.client.from("profiles").select("id");
    check("RH vê só o próprio perfil", data?.length === 1 && data[0].id === rhU1.id, `${data?.length} perfil(is)`);
  }
  {
    const { data } = await admU1.client.from("profiles").select("id").like("email", `${PREFIX}.%`);
    const ids = new Set(data?.map((row) => row.id));
    check(
      "Responsável da U01 vê a equipe da U01, não a da U04",
      ids.has(admU1.id) && ids.has(rhU1.id) && !ids.has(rhU4.id) && !ids.has(geral.id),
    );
  }

  // 2. Convite: conta nova no Auth (chave secreta) + perfil com a sessão de quem convida
  {
    const { data, error } = await admin.auth.admin.createUser({ email: invitee.email, email_confirm: false });
    if (error) throw error;
    invitee.id = data.user.id;

    const asAdminUnit = await admU1.client.from("profiles").insert({
      id: invitee.id,
      email: invitee.email,
      full_name: invitee.name,
      role: "admin_unidade",
      unit_id: unitId("01"),
    });
    check("Responsável da unidade não cria outro responsável", asAdminUnit.error?.code === "42501", asAdminUnit.error?.code);

    const otherUnit = await admU1.client.from("profiles").insert({
      id: invitee.id,
      email: invitee.email,
      full_name: invitee.name,
      role: "rh",
      unit_id: unitId("04"),
    });
    check("Responsável da unidade não cria RH em outra unidade", otherUnit.error?.code === "42501", otherUnit.error?.code);

    const byRh = await rhU1.client.from("profiles").insert({
      id: invitee.id,
      email: invitee.email,
      full_name: invitee.name,
      role: "rh",
      unit_id: unitId("01"),
    });
    check("RH não cria perfis", byRh.error?.code === "42501", byRh.error?.code);

    const ok = await admU1.client.from("profiles").insert({
      id: invitee.id,
      email: invitee.email,
      full_name: invitee.name,
      role: "rh",
      unit_id: unitId("01"),
    });
    check("Responsável da unidade cria RH da própria unidade", !ok.error, ok.error?.message);
  }

  // 3. Ninguém altera o próprio perfil
  {
    const { data } = await rhU1.client.from("profiles").update({ role: "admin_geral", unit_id: null }).eq("id", rhU1.id).select("id");
    check("RH não altera o próprio papel", !data?.length);
  }
  {
    const { data } = await geral.client.from("profiles").update({ active: false }).eq("id", geral.id).select("id");
    check("Admin geral não desativa a si mesmo", !data?.length);
  }
  {
    const { data } = await admU1.client.from("profiles").update({ active: false }).eq("id", rhU4.id).select("id");
    check("Responsável da U01 não desativa RH da U04", !data?.length);
  }

  // 4. Desativação: perfil inativo (RLS) + bloqueio no Auth
  {
    const { data: unitsBefore } = await rhU1.client.from("units").select("id");
    const { data } = await admU1.client.from("profiles").update({ active: false }).eq("id", rhU1.id).select("id");
    check("Responsável da U01 desativa RH da U01", data?.length === 1);

    const { data: unitsAfter } = await rhU1.client.from("units").select("id");
    check(
      "RH desativado perde acesso aos dados na hora, mesmo com sessão aberta",
      unitsBefore?.length === 1 && unitsAfter?.length === 0,
      `antes ${unitsBefore?.length}, depois ${unitsAfter?.length}`,
    );

    const { error: banError } = await admin.auth.admin.updateUserById(rhU1.id, { ban_duration: "876000h" });
    if (banError) throw banError;
    const { error: loginError } = await newClient().auth.signInWithPassword({ email: rhU1.email, password: rhU1.password });
    check("RH desativado não consegue entrar", loginError?.code === "user_banned", loginError?.code);

    await admU1.client.from("profiles").update({ active: true }).eq("id", rhU1.id);
    await admin.auth.admin.updateUserById(rhU1.id, { ban_duration: "none" });
    const { error: reLogin } = await newClient().auth.signInWithPassword({ email: rhU1.email, password: rhU1.password });
    check("RH reativado volta a entrar", !reLogin, reLogin?.code);
  }

  // 5. Auditoria e acesso sem login
  {
    const { data } = await geral.client
      .from("audit_logs")
      .select("actor_id")
      .eq("table_name", "profiles")
      .eq("action", "INSERT")
      .eq("record_id", invitee.id);
    check("Criação do perfil convidado auditada com o autor", data?.length === 1 && data[0].actor_id === admU1.id);
  }
  {
    const { data } = await rhU1.client.from("audit_logs").select("id").limit(1);
    check("RH não lê a auditoria", !data?.length);
  }
  {
    const { error } = await newClient().from("profiles").select("id").limit(1);
    check("Sem login não lê perfis", error?.code === "42501", error?.code);
  }
  {
    const { error } = await newClient().auth.signUp({ email: `${PREFIX}.cadastro@example.com`, password: newPassword() });
    check("Cadastro público bloqueado", error?.code === "signup_disabled", error?.code);
  }

  if (keep) {
    const lines = [
      "# Usuários FICTÍCIOS do superrh-dev para teste manual. Apagar com:",
      "#   node scripts/teste-auth-integracao.mjs --limpar",
      ...Object.entries(people).flatMap(([key, person]) => [
        `TESTE_${key.toUpperCase()}_EMAIL=${person.email}`,
        `TESTE_${key.toUpperCase()}_SENHA=${person.password}`,
      ]),
    ];
    writeFileSync(".env.test.local", `${lines.join("\n")}\n`, "utf8");
  }
} catch (error) {
  failedSetup = true;
  console.error("ERRO no teste:", error?.message ?? error);
} finally {
  if (!keep) {
    const removed = await cleanup();
    console.log(`\nUsuários fictícios apagados: ${removed}`);
  } else {
    console.log("\nUsuários fictícios mantidos para teste manual (credenciais em .env.test.local).");
  }
}

const passed = results.filter(Boolean).length;
console.log(`${passed} de ${results.length} verificações passaram.`);
process.exit(!failedSetup && passed === results.length ? 0 : 1);
