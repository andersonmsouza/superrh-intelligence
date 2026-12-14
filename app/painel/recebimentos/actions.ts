"use server";

import { refresh } from "next/cache";

import type { FormState } from "@/components/form";
import { getSession } from "@/lib/auth/dal";
import { isUuid } from "@/lib/candidates/rules";
import { createClient } from "@/lib/supabase/server";

/** Admin geral marca uma pendência de recebimento como resolvida (D-54). O banco confere de novo. */
export async function resolveAttention(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await getSession();
  const resumeId = String(formData.get("resumeId") ?? "");
  if (session.status !== "active" || session.profile.role !== "admin_geral" || !isUuid(resumeId)) {
    return { status: "error", message: "Você não tem permissão para esta ação." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("resolve_inbound_attention", { p_resume: resumeId });
  if (error) return { status: "error", message: "Não foi possível marcar como resolvido. Recarregue a página." };
  refresh();
  return { status: "success", message: "Marcado como resolvido." };
}
