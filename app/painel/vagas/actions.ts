"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import type { FormState } from "@/components/form";
import { getSession, type CurrentProfile } from "@/lib/auth/dal";
import { cleanText, isUuid } from "@/lib/candidates/rules";
import {
  canChangeStatus,
  isCloseReason,
  jobFormValues,
  readJobForm,
  validateJob,
  type JobStatus,
} from "@/lib/jobs/rules";
import { createClient } from "@/lib/supabase/server";
import { demoBlocked, isDemo } from "@/lib/demo/mode";

const notAllowed: FormState = { status: "error", message: "Você não tem permissão para esta ação." };

async function activeProfile(): Promise<CurrentProfile | null> {
  const session = await getSession();
  return session.status === "active" ? session.profile : null;
}

/** Mensagem do banco (regras do trigger validate_job) em português para a pessoa. */
function jobErrorMessage(error: { code?: string; message?: string }): string {
  if (error.code === "23514" && error.message?.includes("cargo")) return "Escolha o cargo antes de abrir a vaga.";
  if (error.code === "23514") return "Essa mudança de situação não é permitida.";
  if (error.code === "42501" && error.message?.includes("encerrada")) return "Vaga encerrada não pode ser alterada. Duplique para abrir outra.";
  return "Não foi possível salvar a vaga. Tente de novo.";
}

/**
 * Cria a vaga (6.1). A unidade é a de quem cria; o admin geral escolhe.
 * "Salvar rascunho" ou "Publicar" (aberta). O banco confere tudo de novo.
 */
export async function createJob(_prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await activeProfile();
  if (!profile) return notAllowed;

  const publishing = formData.get("intent") === "publicar";
  const input = readJobForm(formData);
  const values = { ...jobFormValues(input), unitId: String(formData.get("unitId") ?? "") };
  const fieldErrors = validateJob(input, publishing);

  const unitId = profile.role === "admin_geral" ? values.unitId : profile.unit?.id;
  if (!unitId || !isUuid(unitId)) fieldErrors.unitId = ["Escolha a unidade."];
  if (Object.keys(fieldErrors).length) return { status: "error", fieldErrors, values };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .insert({
      unit_id: unitId!,
      created_by: profile.id,
      status: publishing ? "aberta" : "rascunho",
      position_id: input.positionId || null,
      title: input.title,
      description: input.description || null,
      required_requirements: input.required,
      desired_requirements: input.desired,
      competencies: input.competencies,
      education_level: input.educationLevel || null,
      experience: input.experience || null,
    })
    .select("id")
    .single();

  if (error || !data) return { status: "error", message: error ? jobErrorMessage(error) : notAllowed.message, values };
  redirect(`/painel/vagas/${data.id}?vaga=${publishing ? "publicada" : "rascunho"}`);
}

/** Edita o conteúdo da vaga (6.2). Vaga encerrada não muda (D-46). */
export async function updateJob(_prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await activeProfile();
  if (!profile) return notAllowed;

  const jobId = String(formData.get("jobId") ?? "");
  if (!isUuid(jobId)) return notAllowed;
  const input = readJobForm(formData);
  const values = jobFormValues(input);
  const publishing = formData.get("isOpen") === "true";
  const fieldErrors = validateJob(input, publishing);
  if (Object.keys(fieldErrors).length) return { status: "error", fieldErrors, values };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .update({
      position_id: input.positionId || null,
      title: input.title,
      description: input.description || null,
      required_requirements: input.required,
      desired_requirements: input.desired,
      competencies: input.competencies,
      education_level: input.educationLevel || null,
      experience: input.experience || null,
    })
    .eq("id", jobId)
    .select("id");

  if (error) return { status: "error", message: jobErrorMessage(error), values };
  if (!data?.length) return notAllowed;
  redirect(`/painel/vagas/${jobId}?vaga=atualizada`);
}

/** Publicar, pausar, reabrir ou encerrar (6.3, 6.14). Encerrar exige motivo. */
export async function changeJobStatus(_prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await activeProfile();
  if (!profile) return notAllowed;

  const jobId = String(formData.get("jobId") ?? "");
  const from = String(formData.get("from") ?? "") as JobStatus;
  const to = String(formData.get("to") ?? "") as JobStatus;
  if (!isUuid(jobId) || !canChangeStatus(from, to)) return { status: "error", message: "Essa mudança de situação não é permitida." };

  const reason = formData.get("closeReason");
  const note = cleanText(formData.get("closeNote"), 500);
  if (to === "encerrada" && !isCloseReason(reason)) {
    return { status: "error", fieldErrors: { closeReason: ["Escolha o motivo do encerramento."] } };
  }
  if (to === "encerrada" && reason === "outro" && note.length < 3) {
    return { status: "error", fieldErrors: { closeNote: ["Descreva o motivo."] }, values: { closeNote: note } };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .update(
      to === "encerrada"
        ? { status: to, close_reason: reason as "preenchida" | "cancelada" | "outro", close_note: note || null }
        : { status: to },
    )
    .eq("id", jobId)
    .eq("status", from)
    .select("id");

  if (error) return { status: "error", message: jobErrorMessage(error) };
  if (!data?.length) return { status: "error", message: "A vaga mudou enquanto você olhava. Recarregue a página." };

  refresh();
  const messages: Record<JobStatus, string> = {
    aberta: from === "pausada" ? "Vaga reaberta." : "Vaga publicada.",
    pausada: "Vaga pausada. Ela não recebe novos candidatos até ser reaberta.",
    encerrada: "Vaga encerrada.",
    rascunho: "",
  };
  return { status: "success", message: messages[to] };
}

/** Duplica a vaga como rascunho (D-46) e abre a cópia para edição. */
export async function duplicateJob(_prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await activeProfile();
  if (!profile) return notAllowed;
  const jobId = String(formData.get("jobId") ?? "");
  if (!isUuid(jobId)) return notAllowed;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("duplicate_job", { p_job_id: jobId });
  if (error || !data) return { status: "error", message: "Não foi possível duplicar a vaga." };
  redirect(`/painel/vagas/${data}/editar?vaga=copia`);
}

/** Associa um candidato liberado para a unidade a uma vaga aberta (6.15, 6.16). */
export async function addApplication(_prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await activeProfile();
  if (!profile) return notAllowed;

  const jobId = String(formData.get("jobId") ?? "");
  const candidateId = String(formData.get("candidateId") ?? "");
  const unitId = String(formData.get("unitId") ?? "");
  if (!isUuid(jobId) || !isUuid(candidateId) || !isUuid(unitId)) return notAllowed;

  const supabase = await createClient();
  const { error } = await supabase
    .from("job_applications")
    .insert({ job_id: jobId, candidate_id: candidateId, unit_id: unitId, created_by: profile.id });

  if (error?.code === "23505") return { status: "error", message: "Este candidato já está na vaga." };
  if (error?.code === "23514") return { status: "error", message: "Só é possível adicionar candidatos a uma vaga aberta." };
  if (error?.code === "42501") return { status: "error", message: "O candidato não está liberado para a unidade desta vaga." };
  if (error) return { status: "error", message: "Não foi possível adicionar o candidato." };

  refresh();
  return { status: "success", message: "Candidato adicionado à vaga, na etapa Triagem." };
}

/** Remove uma associação feita por engano (só na etapa inicial e com a vaga não encerrada). */
export async function removeApplication(_prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await activeProfile();
  if (!profile) return notAllowed;
  const applicationId = String(formData.get("applicationId") ?? "");
  if (!isUuid(applicationId)) return notAllowed;

  const supabase = await createClient();
  const { data, error } = await supabase.from("job_applications").delete().eq("id", applicationId).select("id");
  if (error?.code === "42501") return { status: "error", message: error.message };
  if (error || !data?.length) return notAllowed;

  refresh();
  return { status: "success", message: "Candidato retirado da vaga." };
}

/* ---------------------------------------------------------------------------
 * Cargos (D-44): só o admin geral
 * ------------------------------------------------------------------------- */

async function adminGeral(): Promise<boolean> {
  const profile = await activeProfile();
  return profile?.role === "admin_geral";
}

export async function createPosition(_prev: FormState, formData: FormData): Promise<FormState> {
  if (isDemo) return demoBlocked("a lista de cargos fica fixa.");
  if (!(await adminGeral())) return notAllowed;
  const name = cleanText(formData.get("name"), 80);
  if (name.length < 2 || name.length > 80) {
    return { status: "error", fieldErrors: { name: ["Informe um nome entre 2 e 80 caracteres."] }, values: { name } };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("job_positions").insert({ name });
  if (error?.code === "23505") return { status: "error", fieldErrors: { name: ["Este cargo já existe."] }, values: { name } };
  if (error) return { status: "error", message: "Não foi possível criar o cargo.", values: { name } };
  refresh();
  return { status: "success", message: `Cargo “${name}” criado.` };
}

export async function updatePosition(_prev: FormState, formData: FormData): Promise<FormState> {
  if (isDemo) return demoBlocked("a lista de cargos fica fixa.");
  if (!(await adminGeral())) return notAllowed;
  const positionId = String(formData.get("positionId") ?? "");
  const name = cleanText(formData.get("name"), 80);
  if (!isUuid(positionId)) return notAllowed;
  if (name.length < 2 || name.length > 80) {
    return { status: "error", fieldErrors: { name: ["Informe um nome entre 2 e 80 caracteres."] }, values: { name } };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("job_positions")
    .update({ name, active: formData.get("active") === "on" })
    .eq("id", positionId)
    .select("id");
  if (error?.code === "23505") return { status: "error", fieldErrors: { name: ["Este cargo já existe."] }, values: { name } };
  if (error || !data?.length) return { status: "error", message: "Não foi possível salvar o cargo.", values: { name } };
  refresh();
  return { status: "success", message: "Cargo atualizado." };
}
