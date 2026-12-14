import "server-only";

import { cache } from "react";

import type { UserRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

/**
 * Leituras do painel (Fase 4). Todas com a sessão do usuário, sob RLS:
 * o banco devolve só o que o perfil pode ver. Nada aqui usa a chave secreta.
 */

export type UnitRow = { id: string; code: string; name: string; location: string | null; active: boolean };

export type TeamMember = {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  active: boolean;
  unitId: string | null;
};

/** Unidades visíveis ao usuário, por código. */
export const listUnits = cache(async (): Promise<{ units: UnitRow[]; failed: boolean }> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("units").select("id, code, name, location, active").order("code");
  return { units: data ?? [], failed: Boolean(error) };
});

/** Uma unidade pelo código. null quando não existe ou o RLS não deixa ver (mesma resposta nos dois casos). */
export const getUnitByCode = cache(async (code: string): Promise<UnitRow | null> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("units")
    .select("id, code, name, location, active")
    .eq("code", code)
    .maybeSingle();
  return data ?? null;
});

/** Perfis visíveis ao usuário (admin geral: todos; responsável: a própria unidade; RH: só o próprio). */
export const listTeam = cache(async (): Promise<{ members: TeamMember[]; failed: boolean }> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, active, unit_id")
    .order("active", { ascending: false })
    .order("full_name");
  return {
    members: (data ?? []).map((row) => ({
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      role: row.role,
      active: row.active,
      unitId: row.unit_id,
    })),
    failed: Boolean(error),
  };
});

/** Resumo de equipe por unidade, a partir dos perfis visíveis. */
export function summarizeTeam(members: TeamMember[], unitId: string) {
  const inUnit = members.filter((member) => member.unitId === unitId);
  const active = inUnit.filter((member) => member.active);
  return {
    active: active.length,
    inactive: inUnit.length - active.length,
    managers: active.filter((member) => member.role === "admin_unidade"),
    recruiters: active.filter((member) => member.role === "rh").length,
  };
}
