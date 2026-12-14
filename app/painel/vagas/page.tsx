import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Badge, Card, EmptyState, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { requireActiveProfile } from "@/lib/auth/dal";
import { listJobs, listPositions } from "@/lib/jobs/queries";
import { hasJobFilters, jobStatusLabels, jobStatusTone as statusTone, parseJobFilters } from "@/lib/jobs/rules";
import { listUnits } from "@/lib/panel/queries";

export const metadata: Metadata = { title: "Vagas" };

export default function JobsPage({ searchParams }: PageProps<"/painel/vagas">) {
  return (
    <Suspense fallback={<PageSkeleton blocks={4} />}>
      <Jobs searchParams={searchParams} />
    </Suspense>
  );
}

const inputClass = "w-full rounded-md border border-line bg-surface px-3 py-2 text-sm";
const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });

async function Jobs({ searchParams }: { searchParams: PageProps<"/painel/vagas">["searchParams"] }) {
  const profile = await requireActiveProfile();
  const isGeneral = profile.role === "admin_geral";
  const parsed = parseJobFilters(await searchParams);
  const filters = isGeneral ? parsed : { ...parsed, unit: null };

  const [positions, { units }] = await Promise.all([listPositions(), listUnits()]);
  const unitId = filters.unit ? (units.find((unit) => unit.code === filters.unit)?.id ?? null) : null;
  const { items, failed } = await listJobs({ ...filters, unitId });
  const filtered = hasJobFilters(filters);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Vagas"
        description={
          isGeneral
            ? "Vagas de todas as unidades. Cada unidade vê e gerencia só as próprias."
            : `Vagas da unidade ${profile.unit?.name ?? ""}.`
        }
        actions={
          <>
            {isGeneral ? (
              <Link
                href="/painel/vagas/cargos"
                className="inline-flex rounded-md border border-line bg-surface px-4 py-2.5 text-sm font-bold hover:bg-line/40"
              >
                Cargos
              </Link>
            ) : null}
            {isGeneral || profile.role === "admin_unidade" ? (
              <Link
                href="/painel/vagas/etapas"
                className="inline-flex rounded-md border border-line bg-surface px-4 py-2.5 text-sm font-bold hover:bg-line/40"
              >
                Etapas
              </Link>
            ) : null}
            <Link
              href="/painel/vagas/nova"
              className="inline-flex rounded-md bg-tag px-4 py-2.5 text-sm font-bold text-tag-ink hover:brightness-95"
            >
              Nova vaga
            </Link>
          </>
        }
      />

      <form method="get" role="search" aria-label="Filtrar vagas" className="flex flex-col gap-3">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            <label className="sr-only" htmlFor="busca">
              Buscar por título ou cargo
            </label>
            <input id="busca" name="busca" type="search" defaultValue={filters.query} placeholder="Buscar por título ou cargo" className={inputClass} />
          </div>
          <button type="submit" className="rounded-md border border-line bg-surface px-4 py-2 text-sm font-bold hover:bg-line/40">
            Filtrar
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="sr-only" htmlFor="situacao">
              Situação
            </label>
            <select id="situacao" name="situacao" defaultValue={filters.status ?? "todas"} className={inputClass}>
              <option value="ativas">Em andamento (rascunho, aberta, pausada)</option>
              <option value="aberta">Abertas</option>
              <option value="pausada">Pausadas</option>
              <option value="rascunho">Rascunhos</option>
              <option value="encerrada">Encerradas</option>
              <option value="todas">Todas</option>
            </select>
          </div>
          <div>
            <label className="sr-only" htmlFor="cargo">
              Cargo
            </label>
            <select id="cargo" name="cargo" defaultValue={filters.position ?? ""} className={inputClass}>
              <option value="">Todos os cargos</option>
              {positions.map((position) => (
                <option key={position.id} value={position.id}>
                  {position.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="sr-only" htmlFor="periodo">
              Criada em
            </label>
            <select id="periodo" name="periodo" defaultValue={filters.period ?? ""} className={inputClass}>
              <option value="">Qualquer data</option>
              <option value="30">Últimos 30 dias</option>
              <option value="90">Últimos 90 dias</option>
              <option value="365">Último ano</option>
            </select>
          </div>
          {isGeneral ? (
            <div>
              <label className="sr-only" htmlFor="unidade">
                Unidade
              </label>
              <select id="unidade" name="unidade" defaultValue={filters.unit ?? ""} className={inputClass}>
                <option value="">Todas as unidades</option>
                {units.map((unit) => (
                  <option key={unit.id} value={unit.code}>
                    {unit.code} · {unit.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>
      </form>

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="lista-vagas" className="text-lg font-bold">
          Resultado
        </h2>
        <p className="text-sm text-ink-soft" aria-live="polite">
          {items.length} {items.length === 1 ? "vaga" : "vagas"}
          {filtered ? (
            <>
              {" · "}
              <Link href="/painel/vagas" className="font-semibold text-ink underline underline-offset-4">
                Limpar filtros
              </Link>
            </>
          ) : null}
        </p>
      </div>

      {failed ? (
        <Notice tone="negative">Não foi possível carregar as vagas. Recarregue a página.</Notice>
      ) : items.length ? (
        <Card>
          <ul aria-labelledby="lista-vagas" className="divide-y divide-line">
            {items.map((job) => (
              <li key={job.id} className="relative flex flex-col gap-2 p-4 hover:bg-sunken/60 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <Link
                    href={`/painel/vagas/${job.id}`}
                    className="font-semibold underline-offset-4 after:absolute after:inset-0 hover:underline"
                  >
                    {job.title}
                  </Link>
                  <p className="truncate text-sm text-ink-soft">
                    {[job.positionName ?? "Sem cargo", isGeneral ? `${job.unitCode} · ${job.unitName}` : null].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <Badge tone={statusTone[job.status]}>{jobStatusLabels[job.status]}</Badge>
                  <span className="text-xs text-ink-soft">
                    {job.applications} {job.applications === 1 ? "candidato" : "candidatos"} · criada em{" "}
                    {dateFormat.format(new Date(job.createdAt))}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <EmptyState title={filtered ? "Nenhuma vaga com esses filtros." : "Nenhuma vaga em andamento."}>
          {filtered ? "Tente outros filtros ou limpe a busca." : "Crie a primeira vaga em “Nova vaga”."}
        </EmptyState>
      )}
    </div>
  );
}
