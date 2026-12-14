"use server";

import { refresh } from "next/cache";

import type { FormState } from "@/components/form";
import { getSession } from "@/lib/auth/dal";
import { cleanText, isUuid } from "@/lib/candidates/rules";
import { createClient } from "@/lib/supabase/server";
import { demoBlocked, isDemo } from "@/lib/demo/mode";

const notAllowed: FormState = { status: "error", message: "Você não tem permissão para esta ação." };

/** id do admin geral ativo, ou null. */
async function adminGeralId(): Promise<string | null> {
  const session = await getSession();
  return session.status === "active" && session.profile.role === "admin_geral" ? session.profile.id : null;
}

/** "Sol Nascente, Pôr do Sol" → ["Sol Nascente", "Pôr do Sol"], sem repetições. */
function readAliases(value: FormDataEntryValue | null): string[] | null {
  const aliases = [
    ...new Set(
      String(value ?? "")
        .split(/[,;\n]/)
        .map((alias) => alias.replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  ];
  if (aliases.length > 30 || aliases.some((alias) => alias.length > 120)) return null;
  return aliases;
}

function readRegion(formData: FormData) {
  const name = cleanText(formData.get("name"), 120);
  const aliases = readAliases(formData.get("aliases"));
  const fieldErrors: Record<string, string[]> = {};
  if (name.length < 2 || name.length > 120) fieldErrors.name = ["Informe um nome entre 2 e 120 caracteres."];
  if (!aliases) fieldErrors.aliases = ["Até 30 variações, com até 120 caracteres cada."];
  return { name, aliases: aliases ?? [], fieldErrors, values: { name, aliases: String(formData.get("aliases") ?? "") } };
}

export async function createRegion(_prev: FormState, formData: FormData): Promise<FormState> {
  if (isDemo) return demoBlocked("a configuração das regiões fica fixa.");
  if (!(await adminGeralId())) return notAllowed;
  const { name, aliases, fieldErrors, values } = readRegion(formData);
  if (Object.keys(fieldErrors).length) return { status: "error", fieldErrors, values };

  const supabase = await createClient();
  const { error } = await supabase.from("regions").insert({ name, aliases });
  if (error?.code === "23505") return { status: "error", fieldErrors: { name: ["Já existe uma região com este nome."] }, values };
  if (error) return { status: "error", message: "Não foi possível criar a região.", values };

  refresh();
  return { status: "success", message: `Região “${name}” criada.` };
}

/**
 * Altera nome, variações, situação e unidades de uma região.
 * Ligar a região a uma unidade libera para ela os candidatos já cadastrados da
 * região (trigger no banco). Desligar não retira o que já foi liberado (D-42).
 */
export async function updateRegion(_prev: FormState, formData: FormData): Promise<FormState> {
  if (isDemo) return demoBlocked("a configuração das regiões fica fixa.");
  const adminId = await adminGeralId();
  if (!adminId) return notAllowed;
  const regionId = String(formData.get("regionId") ?? "");
  if (!isUuid(regionId)) return notAllowed;

  const { name, aliases, fieldErrors, values } = readRegion(formData);
  const unitIds = formData.getAll("unitIds").map(String);
  if (unitIds.some((id) => !isUuid(id))) return notAllowed;
  if (Object.keys(fieldErrors).length) return { status: "error", fieldErrors, values };

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("regions")
    .update({ name, aliases, active: formData.get("active") === "on" })
    .eq("id", regionId)
    .select("id");
  if (error?.code === "23505") return { status: "error", fieldErrors: { name: ["Já existe uma região com este nome."] }, values };
  if (error || !updated?.length) return { status: "error", message: "Não foi possível salvar a região.", values };

  const { data: links } = await supabase.from("unit_regions").select("unit_id").eq("region_id", regionId);
  const current = new Set((links ?? []).map((link) => link.unit_id));
  const wanted = new Set(unitIds);
  const toAdd = [...wanted].filter((id) => !current.has(id));
  const toRemove = [...current].filter((id) => !wanted.has(id));

  if (toAdd.length) {
    const { error: addError } = await supabase
      .from("unit_regions")
      .insert(toAdd.map((unitId) => ({ unit_id: unitId, region_id: regionId, created_by: adminId })));
    if (addError) return { status: "error", message: "Região salva, mas as unidades não foram atualizadas.", values };
  }
  if (toRemove.length) {
    const { error: removeError } = await supabase
      .from("unit_regions")
      .delete()
      .eq("region_id", regionId)
      .in("unit_id", toRemove);
    if (removeError) return { status: "error", message: "Região salva, mas as unidades não foram atualizadas.", values };
  }

  refresh();
  return { status: "success", message: "Região atualizada." };
}
