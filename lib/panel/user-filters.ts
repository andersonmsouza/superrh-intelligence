/**
 * Filtros da lista de usuários (Fase 4). Só organiza o que o RLS já devolveu:
 * não é mecanismo de segurança.
 */

export type UserStatusFilter = "todos" | "ativos" | "desativados";

export type UserFilters = {
  /** Código da unidade, "geral" (admins gerais, sem unidade) ou null (todas). */
  unit: string | null;
  status: UserStatusFilter;
  query: string;
};

type Filterable = { fullName: string; email: string; active: boolean; unitCode: string | null };

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/** Lê os filtros da URL, descartando valores inválidos. */
export function parseUserFilters(searchParams: Record<string, string | string[] | undefined>): UserFilters {
  const unit = first(searchParams.unidade);
  const status = first(searchParams.situacao);
  return {
    unit: /^\d{2}$/.test(unit) || unit === "geral" ? unit : null,
    status: status === "ativos" || status === "desativados" ? status : "todos",
    query: first(searchParams.busca).trim().slice(0, 80),
  };
}

/** Minúsculas e sem acentos, para a busca achar "Conceição" digitando "conceicao". */
export function normalizeSearch(value: string): string {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

export function filterUsers<T extends Filterable>(users: T[], filters: UserFilters): T[] {
  const query = normalizeSearch(filters.query);
  return users.filter((user) => {
    if (filters.unit === "geral" && user.unitCode !== null) return false;
    if (filters.unit && filters.unit !== "geral" && user.unitCode !== filters.unit) return false;
    if (filters.status === "ativos" && !user.active) return false;
    if (filters.status === "desativados" && user.active) return false;
    if (query && !normalizeSearch(`${user.fullName} ${user.email}`).includes(query)) return false;
    return true;
  });
}
