"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import type { FormState } from "@/components/form";
import { readExtraction, readProfileForm } from "@/lib/ai/rules";
import { getSession } from "@/lib/auth/dal";
import { isUuid } from "@/lib/candidates/rules";
import { createClient } from "@/lib/supabase/server";
import { demoBlocked, isDemo } from "@/lib/demo/mode";

const notAllowed: FormState = { status: "error", message: "Você não tem permissão para esta ação." };

/**
 * Pede uma análise à IA (leitura do currículo ou comparação com a vaga).
 * O banco confere se a pessoa pode ver o alvo e não duplica pedidos na fila (D-50).
 */
export async function requestAnalysis(_prev: FormState, formData: FormData): Promise<FormState> {
  if (isDemo) return demoBlocked("a análise por IA fica desligada; os resultados exibidos foram gerados antes, com dados fictícios.");
  const session = await getSession();
  if (session.status !== "active") return notAllowed;
  const type = formData.get("type");
  const target = String(formData.get("target") ?? "");
  if ((type !== "extracao" && type !== "compatibilidade") || !isUuid(target)) return notAllowed;

  const supabase = await createClient();
  const { error } = await supabase.rpc("request_ai_analysis", { p_type: type, p_target: target });
  if (error?.code === "23514") return { status: "error", message: error.message };
  if (error) return notAllowed;

  refresh();
  return {
    status: "success",
    message: "Pedido enviado à IA. O resultado aparece aqui em instantes, se o serviço de processamento estiver ligado.",
  };
}

/** Admin geral aprova (e corrige) o perfil profissional extraído pela IA (D-48). */
export async function approveProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  if (isDemo) return demoBlocked("a aprovação do perfil lido pela IA fica desativada.");
  const session = await getSession();
  if (session.status !== "active" || session.profile.role !== "admin_geral") return notAllowed;
  const candidateId = String(formData.get("candidateId") ?? "");
  const analysisId = String(formData.get("analysisId") ?? "");
  if (!isUuid(candidateId) || (analysisId && !isUuid(analysisId))) return notAllowed;

  const supabase = await createClient();
  // A base (contatos, formações, informações ausentes) vem da análise gravada, não do navegador.
  const { data: analysis } = analysisId
    ? await supabase.from("ai_analyses").select("result").eq("id", analysisId).maybeSingle()
    : { data: null };
  const base = analysis ? readExtraction((analysis.result as { dados?: unknown } | null)?.dados) : null;
  if (!base) return { status: "error", message: "A leitura da IA não foi encontrada. Recarregue a página." };

  const { data, errors } = readProfileForm(formData, base);
  if (Object.keys(errors).length) return { status: "error", fieldErrors: errors };

  const { error } = await supabase.rpc("approve_candidate_profile", {
    p_candidate: candidateId,
    p_analysis: analysisId,
    p_data: data,
  });
  if (error) return { status: "error", message: "Não foi possível aprovar o perfil. Tente de novo." };
  redirect(`/painel/candidatos/${candidateId}?perfil=aprovado`);
}
