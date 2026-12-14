"use server";

import { refresh } from "next/cache";

import type { FormState } from "@/components/form";
import { getSession } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { demoBlocked, isDemo } from "@/lib/demo/mode";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readText(formData: FormData, name: string) {
  return String(formData.get(name) ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Altera nome e localização de uma unidade. Só o admin geral: conferido aqui e,
 * de novo, pelo RLS (`units_update`). A alteração é auditada pelo banco.
 * Código e situação (ativa/desativada) não são alterados por esta tela.
 */
export async function updateUnit(_prev: FormState, formData: FormData): Promise<FormState> {
  if (isDemo) return demoBlocked("a configuração das unidades fica fixa.");
  const session = await getSession();
  if (session.status !== "active" || session.profile.role !== "admin_geral") {
    return { status: "error", message: "Você não tem permissão para esta ação." };
  }

  const unitId = String(formData.get("unitId") ?? "");
  const name = readText(formData, "name");
  const location = readText(formData, "location");

  const fieldErrors: Record<string, string[]> = {};
  if (!UUID_PATTERN.test(unitId)) return { status: "error", message: "Unidade inválida." };
  if (name.length < 3 || name.length > 80) fieldErrors.name = ["Informe um nome entre 3 e 80 caracteres."];
  if (location.length > 80) fieldErrors.location = ["Use até 80 caracteres."];
  if (Object.keys(fieldErrors).length) return { status: "error", fieldErrors, values: { name, location } };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("units")
    .update({ name, location: location || null })
    .eq("id", unitId)
    .select("id");

  if (error) {
    return error.code === "23505"
      ? { status: "error", fieldErrors: { name: ["Já existe uma unidade com este nome."] }, values: { name, location } }
      : { status: "error", message: "Não foi possível salvar. Tente de novo.", values: { name, location } };
  }
  if (!data?.length) return { status: "error", message: "Você não tem permissão para esta ação." };

  refresh();
  return { status: "success", message: "Unidade atualizada." };
}
