"use server";

import { refresh } from "next/cache";

import type { FormState } from "@/components/form";
import { getSession } from "@/lib/auth/dal";
import { cleanText, isUuid } from "@/lib/candidates/rules";
import {
  MAX_EVALUATION,
  MAX_REASON,
  MAX_SUMMARY,
  cleanMultiline,
  isInterviewStatus,
  parseLocalDateTime,
  parseRating,
} from "@/lib/recruitment/rules";
import { createClient } from "@/lib/supabase/server";

/**
 * Ações do recrutamento (Fase 9). Conferem a sessão; quem decide o que cada
 * pessoa pode fazer é o banco (RLS e as regras de D-55 a D-58).
 */

const notAllowed: FormState = { status: "error", message: "Você não tem permissão para esta ação." };

async function activeProfileId(): Promise<string | null> {
  const session = await getSession();
  return session.status === "active" ? session.profile.id : null;
}

/** Mensagens do banco que já estão em português e falam com a pessoa. */
function dbMessage(error: { code?: string; message?: string }, fallback: string): string {
  if (["23514", "42501", "22001", "23505"].includes(error.code ?? "") && error.message && !error.message.includes("violates")) {
    return error.message;
  }
  if (error.code === "P0002") return "Candidatura não encontrada.";
  return fallback;
}

/** Move a candidatura para outra etapa (9.4, D-55). */
export async function moveApplication(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await activeProfileId())) return notAllowed;
  const applicationId = String(formData.get("applicationId") ?? "");
  const stageId = String(formData.get("stageId") ?? "");
  const reason = cleanText(formData.get("reason"), MAX_REASON);
  if (!isUuid(applicationId)) return notAllowed;
  if (!isUuid(stageId)) return { status: "error", fieldErrors: { stageId: ["Escolha a etapa."] } };
  if (reason.length > MAX_REASON) {
    return { status: "error", fieldErrors: { reason: [`O motivo pode ter até ${MAX_REASON} caracteres.`] }, values: { reason } };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("move_application", {
    p_application: applicationId,
    p_stage: stageId,
    ...(reason ? { p_reason: reason } : {}),
  });
  if (error?.code === "23514" && error.message.includes("motivo")) {
    return { status: "error", fieldErrors: { reason: [error.message] }, values: { reason, stageId } };
  }
  if (error) return { status: "error", message: dbMessage(error, "Não foi possível mover a candidatura."), values: { reason, stageId } };

  refresh();
  return { status: "success", message: "Etapa atualizada." };
}

function readInterview(formData: FormData) {
  const status = formData.get("status");
  return {
    status: isInterviewStatus(status) ? status : null,
    scheduledAt: parseLocalDateTime(formData.get("scheduledAt")),
    conductedAt: parseLocalDateTime(formData.get("conductedAt")),
    interviewerId: String(formData.get("interviewerId") ?? ""),
    summary: cleanMultiline(formData.get("summary"), MAX_SUMMARY),
    raw: {
      scheduledAt: String(formData.get("scheduledAt") ?? ""),
      conductedAt: String(formData.get("conductedAt") ?? ""),
      interviewerId: String(formData.get("interviewerId") ?? ""),
      status: String(status ?? ""),
    },
  };
}

function validateInterview(input: ReturnType<typeof readInterview>) {
  const fieldErrors: Record<string, string[]> = {};
  if (!input.status) fieldErrors.status = ["Escolha a situação."];
  if (input.raw.scheduledAt && !input.scheduledAt) fieldErrors.scheduledAt = ["Data e hora inválidas."];
  if (input.raw.conductedAt && !input.conductedAt) fieldErrors.conductedAt = ["Data e hora inválidas."];
  if (input.status === "marcada" && !input.scheduledAt) fieldErrors.scheduledAt = ["Informe quando a entrevista está marcada."];
  if (input.status === "realizada" && !input.conductedAt) fieldErrors.conductedAt = ["Informe quando a entrevista aconteceu."];
  if (input.interviewerId && !isUuid(input.interviewerId)) fieldErrors.interviewerId = ["Escolha o entrevistador."];
  if (input.summary.length > MAX_SUMMARY) fieldErrors.summary = [`O resumo pode ter até ${MAX_SUMMARY} caracteres.`];
  return fieldErrors;
}

/** Registra uma entrevista (9.5). Sem agendamento automático: o contato é de uma pessoa (D-17). */
export async function createInterview(_prev: FormState, formData: FormData): Promise<FormState> {
  const profileId = await activeProfileId();
  if (!profileId) return notAllowed;
  const applicationId = String(formData.get("applicationId") ?? "");
  const unitId = String(formData.get("unitId") ?? "");
  if (!isUuid(applicationId) || !isUuid(unitId)) return notAllowed;

  const input = readInterview(formData);
  const fieldErrors = validateInterview(input);
  const values = { ...input.raw, summary: input.summary };
  if (Object.keys(fieldErrors).length) return { status: "error", fieldErrors, values };

  const supabase = await createClient();
  const { error } = await supabase.from("interviews").insert({
    application_id: applicationId,
    unit_id: unitId,
    status: input.status!,
    scheduled_at: input.scheduledAt,
    conducted_at: input.conductedAt,
    interviewer_id: input.interviewerId || null,
    summary: input.summary || null,
    created_by: profileId,
  });
  if (error) return { status: "error", message: dbMessage(error, "Não foi possível registrar a entrevista."), values };

  refresh();
  return { status: "success", message: "Entrevista registrada." };
}

/** Atualiza a situação, as datas, o entrevistador e o resumo de uma entrevista. */
export async function updateInterview(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await activeProfileId())) return notAllowed;
  const interviewId = String(formData.get("interviewId") ?? "");
  if (!isUuid(interviewId)) return notAllowed;

  const input = readInterview(formData);
  const fieldErrors = validateInterview(input);
  const values = { ...input.raw, summary: input.summary };
  if (Object.keys(fieldErrors).length) return { status: "error", fieldErrors, values };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("interviews")
    .update({
      status: input.status!,
      scheduled_at: input.scheduledAt,
      conducted_at: input.conductedAt,
      interviewer_id: input.interviewerId || null,
      summary: input.summary || null,
    })
    .eq("id", interviewId)
    .select("id");
  if (error) return { status: "error", message: dbMessage(error, "Não foi possível salvar a entrevista."), values };
  if (!data?.length) return notAllowed;

  refresh();
  return { status: "success", message: "Entrevista atualizada." };
}

/** Avalia a candidatura com nota de 1 a 5 e comentário (9.6, D-58). */
export async function addEvaluation(_prev: FormState, formData: FormData): Promise<FormState> {
  const profileId = await activeProfileId();
  if (!profileId) return notAllowed;
  const applicationId = String(formData.get("applicationId") ?? "");
  const candidateId = String(formData.get("candidateId") ?? "");
  const unitId = String(formData.get("unitId") ?? "");
  if (!isUuid(applicationId) || !isUuid(candidateId) || !isUuid(unitId)) return notAllowed;

  const rating = parseRating(formData.get("rating"));
  const body = cleanMultiline(formData.get("body"), MAX_EVALUATION);
  const values = { rating: String(formData.get("rating") ?? ""), body };
  const fieldErrors: Record<string, string[]> = {};
  if (!rating) fieldErrors.rating = ["Escolha a nota de 1 a 5."];
  if (body.length < 3) fieldErrors.body = ["Escreva um comentário que explique a nota."];
  if (body.length > MAX_EVALUATION) fieldErrors.body = [`O comentário pode ter até ${MAX_EVALUATION} caracteres.`];
  if (Object.keys(fieldErrors).length) return { status: "error", fieldErrors, values };

  const supabase = await createClient();
  const { error } = await supabase.from("candidate_notes").insert({
    candidate_id: candidateId,
    unit_id: unitId,
    application_id: applicationId,
    kind: "avaliacao",
    rating,
    body,
    author_id: profileId,
  });
  if (error) return { status: "error", message: dbMessage(error, "Não foi possível salvar a avaliação."), values };

  refresh();
  return { status: "success", message: "Avaliação registrada." };
}
