import type { Database } from "@/lib/supabase/database.types";

export type UserRole = Database["public"]["Enums"]["user_role"];

export const roleLabels: Record<UserRole, string> = {
  admin_geral: "Administrador geral",
  admin_unidade: "Responsável da unidade",
  rh: "RH da unidade",
};

export function isUserRole(value: unknown): value is UserRole {
  return value === "admin_geral" || value === "admin_unidade" || value === "rh";
}

/** Papéis que quem convida pode atribuir (D-11, D-21). O banco valida de novo. */
export function invitableRoles(role: UserRole): UserRole[] {
  if (role === "admin_geral") return ["admin_unidade", "rh", "admin_geral"];
  if (role === "admin_unidade") return ["rh"];
  return [];
}
