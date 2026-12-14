import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

import type { UserRole } from "./roles";

/**
 * Camada de acesso a dados da sessão (Data Access Layer).
 *
 * Toda leitura do usuário atual passa por aqui. A identidade vem de `getClaims()`,
 * que valida o token. Papel e unidade vêm de `public.profiles` (nunca de
 * `user_metadata`), lidos com a sessão do usuário, sob RLS.
 *
 * A interface usa estas informações só para decidir o que mostrar. Quem protege
 * os dados é o banco (RLS) e as Server Actions, que verificam tudo de novo.
 */

export type CurrentProfile = {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  active: boolean;
  unit: { id: string; code: string; name: string } | null;
};

export type Session =
  | { status: "anonymous" }
  | { status: "no_profile"; userId: string; email: string | null }
  | { status: "inactive"; userId: string; profile: CurrentProfile }
  | { status: "active"; userId: string; profile: CurrentProfile };

/** Lê a sessão uma vez por requisição (React `cache`). Nunca guarda entre requisições. */
export const getSession = cache(async (): Promise<Session> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return { status: "anonymous" };

  const { data: row } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, active, unit:units(id, code, name)")
    .eq("id", claims.sub)
    .maybeSingle();

  if (!row) {
    return { status: "no_profile", userId: claims.sub, email: typeof claims.email === "string" ? claims.email : null };
  }

  const profile: CurrentProfile = {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    active: row.active,
    unit: row.unit ?? null,
  };
  return { status: profile.active ? "active" : "inactive", userId: claims.sub, profile };
});

/** Exige usuário logado com perfil ativo. Caso contrário, redireciona. */
export async function requireActiveProfile(): Promise<CurrentProfile> {
  const session = await getSession();
  if (session.status === "anonymous") redirect("/entrar");
  if (session.status !== "active") redirect("/painel/sem-acesso");
  return session.profile;
}

/** Exige perfil ativo com um dos papéis indicados. Caso contrário, volta ao painel. */
export async function requireRole(...roles: UserRole[]): Promise<CurrentProfile> {
  const profile = await requireActiveProfile();
  if (!roles.includes(profile.role)) redirect("/painel");
  return profile;
}
