"use server";

import { refresh } from "next/cache";

import type { FormState } from "@/components/form";
import { getSession } from "@/lib/auth/dal";
import { cleanText, isUuid } from "@/lib/candidates/rules";
import { isOutcome } from "@/lib/recruitment/rules";
import { createClient } from "@/lib/supabase/server";

/**
 * Etapas do funil (D-23, D-56). Admin geral: etapas padrão e extras de qualquer
 * unidade. Responsável: extras da própria unidade. O banco confere tudo (RLS e trigger).
 */

const notAllowed: FormState = { status: "error", message: "Você não tem permissão para esta ação." };

async function manager() {
  const session = await getSession();
  if (session.status !== "active") return null;
  const { role } = session.profile;
  return role === "admin_geral" || role === "admin_unidade" ? session.profile : null;
}

function readStage(formData: FormData) {
  const name = cleanText(formData.get("name"), 80);
  const position = Number(formData.get("position"));
  const values = { name, position: String(formData.get("position") ?? "") };
  const fieldErrors: Record<string, string[]> = {};
  if (name.length < 2 || name.length > 80) fieldErrors.name = ["Informe um nome entre 2 e 80 caracteres."];
  if (!Number.isInteger(position) || position < 0 || position > 999) fieldErrors.position = ["Use um número inteiro de 0 a 999."];
  return { name, position, values, fieldErrors };
}

function stageError(error: { code?: string; message?: string }, fallback: string): string {
  if (error.code === "23505" && error.message?.includes("padrão")) return error.message;
  if (error.code === "23505") return "Já existe uma etapa com esse nome aqui.";
  if (error.code === "23514" && error.message && !error.message.includes("violates")) return error.message;
  if (error.code === "42501") return "Você não tem permissão para alterar esta etapa.";
  return fallback;
}

export async function createStage(_prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await manager();
  if (!profile) return notAllowed;
  const { name, position, values, fieldErrors } = readStage(formData);

  const isGeneral = profile.role === "admin_geral";
  const scope = String(formData.get("unitId") ?? "");
  // Responsável: sempre a própria unidade. Admin geral: "padrao" ou uma unidade.
  const unitId = isGeneral ? (scope === "padrao" ? null : scope) : profile.unit?.id ?? "";
  if (unitId !== null && !isUuid(unitId)) fieldErrors.unitId = ["Escolha onde a etapa vale."];
  const outcome = unitId === null && isOutcome(formData.get("outcome")) ? formData.get("outcome") : "em_andamento";
  if (Object.keys(fieldErrors).length) return { status: "error", fieldErrors, values: { ...values, unitId: scope } };

  const supabase = await createClient();
  const { error } = await supabase
    .from("recruitment_stages")
    .insert({ name, position, unit_id: unitId, outcome: outcome as "em_andamento" });
  if (error) return { status: "error", message: stageError(error, "Não foi possível criar a etapa."), values: { ...values, unitId: scope } };

  refresh();
  return { status: "success", message: `Etapa “${name}” criada.` };
}

export async function updateStage(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await manager())) return notAllowed;
  const stageId = String(formData.get("stageId") ?? "");
  if (!isUuid(stageId)) return notAllowed;
  const { name, position, values, fieldErrors } = readStage(formData);
  if (Object.keys(fieldErrors).length) return { status: "error", fieldErrors, values };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recruitment_stages")
    .update({ name, position, active: formData.get("active") === "on" })
    .eq("id", stageId)
    .select("id");
  if (error) return { status: "error", message: stageError(error, "Não foi possível salvar a etapa."), values };
  if (!data?.length) return notAllowed;

  refresh();
  return { status: "success", message: "Etapa salva." };
}
