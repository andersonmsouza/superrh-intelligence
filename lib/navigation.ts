import type { UserRole } from "./auth/roles";

/**
 * Itens do menu do painel por perfil (Fase 4).
 *
 * Só decide o que aparece no menu. Esconder um item não protege nada: cada
 * página confere o papel no servidor e o banco aplica o RLS.
 * Áreas de fases futuras não entram no menu até existirem.
 */

export type NavItem = { href: string; label: string };

type NavProfile = { role: UserRole; unitCode: string | null };

export function unitHref(code: string) {
  return `/painel/unidades/${code}`;
}

export function navItemsFor(profile: NavProfile | null): NavItem[] {
  if (!profile) return [];

  switch (profile.role) {
    case "admin_geral":
      return [
        { href: "/painel", label: "Visão geral" },
        { href: "/painel/vagas", label: "Vagas" },
        { href: "/painel/candidatos", label: "Candidatos" },
        { href: "/painel/recebimentos", label: "Recebimentos" },
        { href: "/painel/indicadores", label: "Indicadores" },
        { href: "/painel/unidades", label: "Unidades" },
        { href: "/painel/regioes", label: "Regiões" },
        { href: "/painel/usuarios", label: "Usuários" },
      ];
    case "admin_unidade":
      return profile.unitCode
        ? [
            { href: unitHref(profile.unitCode), label: "Minha unidade" },
            { href: "/painel/vagas", label: "Vagas" },
            { href: "/painel/candidatos", label: "Candidatos" },
            { href: "/painel/indicadores", label: "Indicadores" },
            { href: "/painel/usuarios", label: "Equipe" },
          ]
        : [];
    case "rh":
      return profile.unitCode
        ? [
            { href: unitHref(profile.unitCode), label: "Minha unidade" },
            { href: "/painel/vagas", label: "Vagas" },
            { href: "/painel/candidatos", label: "Candidatos" },
            { href: "/painel/indicadores", label: "Indicadores" },
          ]
        : [];
  }
}

/**
 * Item ativo para o caminho atual: o de prefixo mais longo que casa.
 * "/painel" só fica ativo na própria página, não nas filhas.
 */
export function activeHref(items: NavItem[], pathname: string): string | null {
  let best: string | null = null;
  for (const { href } of items) {
    const matches = href === "/painel" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
    if (matches && (!best || href.length > best.length)) best = href;
  }
  return best;
}

/** Código de unidade válido na URL: dois dígitos. */
export function isUnitCode(value: string): boolean {
  return /^\d{2}$/.test(value);
}
