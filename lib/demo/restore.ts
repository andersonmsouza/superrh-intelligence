import "server-only";

import { randomBytes } from "node:crypto";

import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";

import {
  buildDemoDataset,
  demoCandidates,
  demoEmail,
  demoPersonas,
  demoResumeKey,
  demoResumeLines,
  fakeResumePdf,
} from "./dataset";
import { isDemo } from "./mode";

/**
 * Restauração da demonstração pública (D-65, D-67). Usa a chave secreta, só no
 * servidor, e só depois de conferir duas vezes que é a demonstração: o site
 * (NEXT_PUBLIC_SUPERRH_DEMO=1) e o banco (private.settings, via demo_mode()).
 * Em desenvolvimento e produção, tudo aqui se recusa a rodar.
 */
async function demoAdmin() {
  if (!isDemo) throw new Error("Modo demonstração desligado neste site.");
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("demo_mode");
  if (error || data !== true) throw new Error("Este banco não está marcado como demonstração.");
  return admin;
}

type Admin = Awaited<ReturnType<typeof demoAdmin>>;

/** Contas fictícias no Auth: cria as que faltam e desbloqueia as existentes. Senha aleatória, nunca usada. */
async function ensureAccounts(admin: Admin) {
  const existing = new Map<string, string>();
  for (let page = 1; page < 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    for (const user of data.users) if (user.email) existing.set(user.email, user.id);
    if (data.users.length < 200) break;
  }
  const users: Record<string, string> = {};
  for (const persona of demoPersonas) {
    const email = demoEmail(persona.key);
    let id = existing.get(email);
    if (!id) {
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password: `${randomBytes(24).toString("base64url")}Aa1`,
        email_confirm: true,
      });
      if (error || !data.user) throw error ?? new Error(`Conta fictícia ${persona.key} não criada.`);
      id = data.user.id;
    } else {
      // Desfaz bloqueio ou troca de e-mail que alguém tenha tentado.
      const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: "none", email, email_confirm: true });
      if (error) throw error;
    }
    users[persona.key] = id;
  }
  return users;
}

async function ensureFiles(admin: Admin) {
  for (const candidate of demoCandidates.filter((c) => c.cv)) {
    const pdf = fakeResumePdf(demoResumeLines(candidate));
    const { error } = await admin.storage
      .from("curriculos")
      .upload(demoResumeKey(candidate.n), pdf, { contentType: "application/pdf", upsert: true });
    if (error) throw error;
  }
}

async function idsByName(admin: Admin) {
  const [units, regions, positions, stages] = await Promise.all([
    admin.from("units").select("id, code"),
    admin.from("regions").select("id, name"),
    admin.from("job_positions").select("id, name"),
    admin.from("recruitment_stages").select("id, name").is("unit_id", null),
  ]);
  for (const result of [units, regions, positions, stages]) if (result.error) throw result.error;
  return {
    units: Object.fromEntries(units.data!.map((u) => [u.code, u.id])),
    regions: Object.fromEntries(regions.data!.map((r) => [r.name, r.id])),
    positions: Object.fromEntries(positions.data!.map((p) => [p.name, p.id])),
    stages: Object.fromEntries(stages.data!.map((s) => [s.name, s.id])),
  };
}

/** Volta a demonstração ao estado original. Devolve as contagens gravadas. */
export async function restoreDemo() {
  const admin = await demoAdmin();
  const users = await ensureAccounts(admin);
  await ensureFiles(admin);
  const dataset = buildDemoDataset({ now: new Date(), users, ...(await idsByName(admin)) });
  // JSON puro (datas já em texto): o tipo Json do Supabase não aceita Record<string, unknown>.
  const { data, error } = await admin.rpc("demo_restore", { p_data: JSON.parse(JSON.stringify(dataset)) as Json });
  if (error) throw new Error(`Restauração recusada pelo banco: ${error.message}`);
  return data;
}

/**
 * Gera, no servidor, o código de acesso de uma conta fictícia (link mágico sem
 * e-mail). Se as contas ainda não existem (primeira visita), restaura antes.
 */
export async function demoAccessToken(personaKey: string) {
  const persona = demoPersonas.find((p) => p.key === personaKey && p.login);
  if (!persona) throw new Error("Perfil de demonstração desconhecido.");
  const admin = await demoAdmin();
  // O link mágico cria a conta se ela não existir, então não serve para saber se a
  // demonstração já foi carregada: quem decide é o perfil da conta fictícia.
  const { data: users, error: usersError } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
  if (usersError) throw usersError;
  const account = users.users.find((user) => user.email === demoEmail(persona.key));
  const profile = account
    ? await admin.from("profiles").select("id").eq("id", account.id).eq("active", true).maybeSingle()
    : null;
  if (profile?.error) throw profile.error;
  if (!profile?.data) await restoreDemo();
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: demoEmail(persona.key) });
  if (error || !data.properties?.hashed_token) throw error ?? new Error("Não foi possível gerar o acesso.");
  return data.properties.hashed_token;
}
