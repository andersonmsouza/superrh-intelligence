"use server";

import { refresh } from "next/cache";

import type { FormState } from "@/components/form";
import { getSession } from "@/lib/auth/dal";
import { invitableRoles, isUserRole, type UserRole } from "@/lib/auth/roles";
import { getSiteUrl } from "@/lib/site";
// Único arquivo autorizado a usar a chave secreta (D-24; regra no eslint.config.mjs).
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { demoBlocked, isDemo } from "@/lib/demo/mode";

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Bloqueio "permanente" no Auth (100 anos), desfeito na reativação. */
const BAN_FOREVER = "876000h";

/** Quem executa precisa estar logado, com perfil ativo e papel de administrador. */
async function requireManager() {
  const session = await getSession();
  if (session.status !== "active") return null;
  const { profile } = session;
  if (profile.role !== "admin_geral" && profile.role !== "admin_unidade") return null;
  return profile;
}

const notAllowed: FormState = { status: "error", message: "Você não tem permissão para esta ação." };

function readName(formData: FormData) {
  return String(formData.get("fullName") ?? "").trim().replace(/\s+/g, " ");
}

/**
 * Convida um usuário (D-11, D-21, D-24, D-26).
 * 1. Confere a permissão de quem convida (aqui e, de novo, no banco).
 * 2. Cria a conta no Auth com a chave secreta e envia o e-mail de convite.
 * 3. Grava o perfil com a sessão de quem convida, sob RLS: o banco decide.
 * 4. Se o perfil não puder ser gravado, apaga a conta recém-criada.
 */
export async function inviteUser(prev: FormState, formData: FormData): Promise<FormState> {
  if (isDemo) return demoBlocked("convites ficam desativados: as contas são fictícias.");
  const result = await sendInvite(prev, formData);
  if (result.status !== "error") return result;
  // Repõe o que foi digitado: o React limpa o formulário após cada envio.
  return {
    ...result,
    values: { fullName: readName(formData), email: String(formData.get("email") ?? "").trim() },
  };
}

async function sendInvite(_prev: FormState, formData: FormData): Promise<FormState> {
  const manager = await requireManager();
  if (!manager) return notAllowed;

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const fullName = readName(formData);
  const roleValue = formData.get("role");
  const role: UserRole | null = isUserRole(roleValue) ? roleValue : null;

  const fieldErrors: Record<string, string[]> = {};
  if (!EMAIL_PATTERN.test(email)) fieldErrors.email = ["Informe um e-mail válido."];
  if (fullName.length < 3 || fullName.length > 160) fieldErrors.fullName = ["Informe o nome completo."];
  if (!role || !invitableRoles(manager.role).includes(role)) fieldErrors.role = ["Escolha um papel permitido."];

  // Admin da unidade só convida para a própria unidade; admin geral escolhe.
  let unitId: string | null = null;
  if (role && role !== "admin_geral") {
    unitId = manager.role === "admin_unidade" ? (manager.unit?.id ?? null) : String(formData.get("unitId") ?? "");
    if (!unitId || !UUID_PATTERN.test(unitId)) fieldErrors.unitId = ["Escolha a unidade."];
  }
  if (Object.keys(fieldErrors).length || !role) return { status: "error", fieldErrors };

  const admin = createAdminClient();
  const redirectTo = new URL("/auth/convite", getSiteUrl()).toString();
  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo });

  if (inviteError || !invited?.user) {
    switch (inviteError?.code) {
      case "email_exists":
      case "user_already_exists":
        return { status: "error", fieldErrors: { email: ["Já existe um acesso com este e-mail."] } };
      case "email_address_invalid":
        return {
          status: "error",
          fieldErrors: { email: ["O Supabase recusou este endereço (domínio inválido ou reservado). Confira o e-mail."] },
        };
      case "email_address_not_authorized":
        return {
          status: "error",
          message:
            "O serviço de e-mail de desenvolvimento só envia para membros da equipe no Supabase. Para convidar outras pessoas é preciso configurar um SMTP próprio (pendência P-11).",
        };
      case "over_email_send_rate_limit":
        return { status: "error", message: "Limite de envio de e-mails atingido. Tente de novo mais tarde." };
      default:
        return { status: "error", message: "Não foi possível enviar o convite. Tente de novo." };
    }
  }

  const supabase = await createClient();
  const { error: profileError } = await supabase
    .from("profiles")
    .insert({ id: invited.user.id, email, full_name: fullName, role, unit_id: unitId });

  if (profileError) {
    await admin.auth.admin.deleteUser(invited.user.id);
    return { status: "error", message: "O banco recusou o perfil. O convite foi cancelado." };
  }

  refresh();
  return { status: "success", message: `Convite enviado para ${email}.` };
}

/**
 * Desativa ou reativa um usuário.
 * Primeiro altera o perfil com a sessão de quem executa (o RLS decide se pode);
 * só se o banco aceitar, bloqueia ou desbloqueia a conta no Auth.
 */
export async function setUserActive(_prev: FormState, formData: FormData): Promise<FormState> {
  if (isDemo) return demoBlocked("a gestão de usuários fica desativada.");
  const manager = await requireManager();
  if (!manager) return notAllowed;

  const userId = String(formData.get("userId") ?? "");
  const active = formData.get("active") === "true";
  if (!UUID_PATTERN.test(userId) || userId === manager.id) return notAllowed;

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("profiles")
    .update({ active })
    .eq("id", userId)
    .select("id");

  if (error || !updated?.length) return notAllowed;

  const admin = createAdminClient();
  const { error: banError } = await admin.auth.admin.updateUserById(userId, {
    ban_duration: active ? "none" : BAN_FOREVER,
  });
  if (banError) {
    // O perfil já foi alterado: o RLS bloqueia os dados mesmo sem o bloqueio no Auth.
    refresh();
    return {
      status: "error",
      message: active
        ? "Perfil reativado, mas a conta continua bloqueada no Auth. Tente reativar de novo."
        : "Perfil desativado (sem acesso aos dados), mas o bloqueio de login falhou. Tente de novo.",
    };
  }

  refresh();
  return { status: "success", message: active ? "Usuário reativado." : "Usuário desativado." };
}

/** Altera nome e, para o admin geral, papel e unidade. O RLS valida cada caso. */
export async function updateUserProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  if (isDemo) return demoBlocked("a gestão de usuários fica desativada.");
  const manager = await requireManager();
  if (!manager) return notAllowed;

  const userId = String(formData.get("userId") ?? "");
  if (!UUID_PATTERN.test(userId) || userId === manager.id) return notAllowed;

  const fullName = readName(formData);
  if (fullName.length < 3 || fullName.length > 160) {
    return { status: "error", fieldErrors: { fullName: ["Informe o nome completo."] } };
  }

  const changes: { full_name: string; role?: UserRole; unit_id?: string | null } = { full_name: fullName };

  if (manager.role === "admin_geral") {
    const roleValue = formData.get("role");
    if (!isUserRole(roleValue)) return { status: "error", fieldErrors: { role: ["Escolha um papel."] } };
    changes.role = roleValue;
    if (roleValue === "admin_geral") {
      changes.unit_id = null;
    } else {
      const unitId = String(formData.get("unitId") ?? "");
      if (!UUID_PATTERN.test(unitId)) return { status: "error", fieldErrors: { unitId: ["Escolha a unidade."] } };
      changes.unit_id = unitId;
    }
  }

  const supabase = await createClient();
  const { data: updated, error } = await supabase.from("profiles").update(changes).eq("id", userId).select("id");
  if (error || !updated?.length) return notAllowed;

  refresh();
  return { status: "success", message: "Dados atualizados." };
}
