"use server";

import { redirect } from "next/navigation";

import type { FormState } from "@/components/form";
import { getSiteUrl } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

import { unmetPasswordRules } from "./password";
import { demoBlocked, isDemo } from "@/lib/demo/mode";

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function readEmail(formData: FormData) {
  return String(formData.get("email") ?? "").trim().toLowerCase();
}

/** Entrar com e-mail e senha. */
export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = readEmail(formData);
  const password = String(formData.get("password") ?? "");

  // Devolve o e-mail digitado: o React limpa o formulário após cada envio.
  const fail = (message: string): FormState => ({ status: "error", message, values: { email } });

  if (!EMAIL_PATTERN.test(email) || !password) {
    return fail("Informe o e-mail e a senha.");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    if (error.code === "user_banned") {
      return fail("Seu acesso está desativado. Procure o administrador.");
    }
    if (error.code === "over_request_rate_limit") {
      return fail("Muitas tentativas. Aguarde alguns minutos e tente de novo.");
    }
    // Mensagem única: não revela se o e-mail existe.
    return fail("E-mail ou senha incorretos.");
  }

  redirect("/painel");
}

/** Sair: encerra a sessão deste navegador. */
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/entrar");
}

/** Pede o e-mail de redefinição de senha. Sempre responde igual, exista a conta ou não. */
export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  if (isDemo) return demoBlocked("as contas são fictícias e entram sem senha.");
  const email = readEmail(formData);
  if (!EMAIL_PATTERN.test(email)) {
    return { status: "error", fieldErrors: { email: ["Informe um e-mail válido."] } };
  }

  const supabase = await createClient();
  const redirectTo = new URL("/auth/callback?next=/definir-senha", getSiteUrl()).toString();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });

  if (error?.code === "over_email_send_rate_limit" || error?.code === "over_request_rate_limit") {
    return { status: "error", message: "Muitas solicitações. Aguarde alguns minutos e tente de novo." };
  }

  return {
    status: "success",
    message: "Se o e-mail estiver cadastrado, você receberá um link para criar uma nova senha. Ele vale por pouco tempo.",
  };
}

/** Define a senha do usuário logado (primeiro acesso por convite ou redefinição). */
export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  if (isDemo) return demoBlocked("as contas são fictícias e entram sem senha.");
  const password = String(formData.get("password") ?? "");
  const confirmation = String(formData.get("confirmation") ?? "");

  const unmet = unmetPasswordRules(password);
  if (unmet.length) {
    return { status: "error", fieldErrors: { password: unmet.map((rule) => `Falta: ${rule.toLowerCase()}.`) } };
  }
  if (password !== confirmation) {
    return { status: "error", fieldErrors: { confirmation: ["As senhas não são iguais."] } };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) {
    return { status: "error", message: "Sua sessão expirou. Abra o link do e-mail de novo." };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") {
      return { status: "error", fieldErrors: { password: ["A nova senha precisa ser diferente da anterior."] } };
    }
    if (error.code === "weak_password") {
      return { status: "error", fieldErrors: { password: ["Senha fraca. Siga as regras abaixo do campo."] } };
    }
    if (error.code === "reauthentication_needed") {
      return { status: "error", message: "Por segurança, abra de novo o link enviado ao seu e-mail." };
    }
    return { status: "error", message: "Não foi possível salvar a senha. Tente de novo." };
  }

  redirect("/painel");
}
