"use server";

import { redirect } from "next/navigation";

import type { FormState } from "@/components/form";
import { isDemo } from "@/lib/demo/mode";
import { demoAccessToken } from "@/lib/demo/restore";
import { createClient } from "@/lib/supabase/server";

/**
 * Entrada sem senha na demonstração (D-65, D-67): o servidor gera o código de
 * acesso da conta fictícia escolhida e o valida na hora, gravando a sessão nos
 * cookies. Nenhum e-mail é enviado e nenhuma senha passa pelo navegador.
 */
export async function enterDemo(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isDemo) return { status: "error", message: "Entrada de demonstração indisponível." };
  const persona = String(formData.get("persona") ?? "");

  try {
    const tokenHash = await demoAccessToken(persona);
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type: "email", token_hash: tokenHash });
    if (error) throw error;
  } catch (error) {
    console.error("Entrada de demonstração falhou:", error);
    return { status: "error", message: "Não foi possível entrar agora. Tente de novo em instantes." };
  }
  redirect("/painel");
}
