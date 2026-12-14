import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Badge, Card, EmptyState, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { requireRole } from "@/lib/auth/dal";
import { invitableRoles, roleLabels } from "@/lib/auth/roles";
import { filterUsers, parseUserFilters, type UserFilters } from "@/lib/panel/user-filters";
import { createClient } from "@/lib/supabase/server";

import { InviteForm } from "./invite-form";
import { UserRowActions } from "./user-row-actions";

export const metadata: Metadata = { title: "Usuários" };

export default function UsersPage({ searchParams }: PageProps<"/painel/usuarios">) {
  return (
    <Suspense fallback={<PageSkeleton blocks={2} />}>
      <Users searchParams={searchParams} />
    </Suspense>
  );
}

async function Users({ searchParams }: { searchParams: PageProps<"/painel/usuarios">["searchParams"] }) {
  const manager = await requireRole("admin_geral", "admin_unidade");
  const supabase = await createClient();
  const isGeneral = manager.role === "admin_geral";

  // As duas consultas passam pelo RLS: o responsável da unidade só recebe a própria unidade.
  const [{ data: rows, error }, { data: units }, params] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, email, full_name, role, active, unit_id, unit:units(code, name)")
      .order("active", { ascending: false })
      .order("full_name"),
    supabase.from("units").select("id, code, name").eq("active", true).order("code"),
    searchParams,
  ]);

  // O filtro de unidade só existe para o admin geral.
  const filters: UserFilters = { ...parseUserFilters(params), ...(isGeneral ? {} : { unit: null }) };
  const users = (rows ?? []).map((row) => ({
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    active: row.active,
    unitId: row.unit_id,
    unitCode: row.unit?.code ?? null,
    unitName: row.unit?.name ?? null,
  }));
  const visible = filterUsers(users, filters);
  const isFiltered = Boolean(filters.unit || filters.query || filters.status !== "todos");
  const unitOptions = (units ?? []).map((unit) => ({ value: unit.id, label: `${unit.code} · ${unit.name}` }));
  const roleOptions = (["admin_geral", "admin_unidade", "rh"] as const).map((role) => ({
    value: role,
    label: roleLabels[role],
  }));

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={isGeneral ? "Usuários" : "Equipe"}
        description={
          isGeneral
            ? "Convide responsáveis de unidade e equipes de RH. Cada pessoa vê apenas os dados da própria unidade."
            : `Convide e gerencie a equipe de RH da unidade ${manager.unit?.name ?? ""}.`
        }
      />

      <div className="grid items-start gap-8 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <section aria-labelledby="convidar" className="xl:sticky xl:top-6">
          <Card className="p-5">
            <h2 id="convidar" className="text-lg font-bold">
              Convidar usuário
            </h2>
            <p className="mt-1 mb-5 text-sm text-ink-soft">
              A pessoa recebe um e-mail para criar a senha. O link vale por 1 hora.
            </p>
            <InviteForm
              roles={invitableRoles(manager.role).map((role) => ({ value: role, label: roleLabels[role] }))}
              units={isGeneral ? unitOptions : []}
            />
          </Card>
        </section>

        <section aria-labelledby="equipe" className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="equipe" className="text-lg font-bold">
              Pessoas
            </h2>
            <p className="text-sm text-ink-soft" aria-live="polite">
              {visible.length === users.length
                ? `${users.length} ${users.length === 1 ? "pessoa" : "pessoas"}`
                : `${visible.length} de ${users.length}`}
            </p>
          </div>

          <form method="get" role="search" aria-label="Filtrar pessoas" className="grid gap-3 sm:grid-cols-[1fr_auto_auto_auto]">
            <label className="sr-only" htmlFor="busca">
              Buscar por nome ou e-mail
            </label>
            <input
              id="busca"
              name="busca"
              type="search"
              defaultValue={filters.query}
              placeholder="Buscar por nome ou e-mail"
              className="w-full rounded-md border border-line bg-surface px-3 py-2 text-sm"
            />
            {isGeneral ? (
              <>
                <label className="sr-only" htmlFor="unidade">
                  Unidade
                </label>
                <select
                  id="unidade"
                  name="unidade"
                  defaultValue={filters.unit ?? ""}
                  className="rounded-md border border-line bg-surface px-3 py-2 text-sm"
                >
                  <option value="">Todas as unidades</option>
                  <option value="geral">Administração geral</option>
                  {(units ?? []).map((unit) => (
                    <option key={unit.id} value={unit.code}>
                      {unit.code} · {unit.name}
                    </option>
                  ))}
                </select>
              </>
            ) : null}
            <label className="sr-only" htmlFor="situacao">
              Situação
            </label>
            <select
              id="situacao"
              name="situacao"
              defaultValue={filters.status}
              className="rounded-md border border-line bg-surface px-3 py-2 text-sm"
            >
              <option value="todos">Todas as situações</option>
              <option value="ativos">Ativos</option>
              <option value="desativados">Desativados</option>
            </select>
            <button
              type="submit"
              className="rounded-md border border-line bg-surface px-4 py-2 text-sm font-bold hover:bg-line/40"
            >
              Filtrar
            </button>
          </form>

          {isFiltered ? (
            <p className="text-sm">
              <Link href="/painel/usuarios" className="font-semibold underline underline-offset-4">
                Limpar filtros
              </Link>
            </p>
          ) : null}

          {error ? (
            <Notice tone="negative">Não foi possível carregar os usuários. Recarregue a página.</Notice>
          ) : visible.length ? (
            <Card>
              <ul className="divide-y divide-line">
                {visible.map((user) => {
                  const isSelf = user.id === manager.id;
                  const canManage = !isSelf && (isGeneral || user.role === "rh");
                  return (
                    <li key={user.id} className="flex flex-col gap-3 p-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className={`min-w-0 ${user.active ? "" : "opacity-60"}`}>
                        <p className="font-semibold">
                          {user.fullName}
                          {isSelf ? <span className="font-normal text-ink-soft"> (você)</span> : null}
                        </p>
                        <p className="truncate text-sm text-ink-soft">{user.email}</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <Badge tone={user.role === "rh" ? "neutral" : "highlight"}>{roleLabels[user.role]}</Badge>
                          <Badge>{user.unitName ?? "Todas as unidades"}</Badge>
                          {user.active ? null : <Badge tone="negative">Desativado</Badge>}
                        </div>
                      </div>
                      {canManage ? (
                        <UserRowActions
                          user={{
                            id: user.id,
                            fullName: user.fullName,
                            role: user.role,
                            unitId: user.unitId,
                            active: user.active,
                          }}
                          canChangeRole={isGeneral}
                          roles={roleOptions}
                          units={unitOptions}
                        />
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </Card>
          ) : (
            <EmptyState title={isFiltered ? "Ninguém encontrado com esses filtros." : "Nenhuma pessoa cadastrada ainda."}>
              {isFiltered ? "Tente outra busca ou limpe os filtros." : "Use o formulário de convite para começar."}
            </EmptyState>
          )}
        </section>
      </div>
    </div>
  );
}
