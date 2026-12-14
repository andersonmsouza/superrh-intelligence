import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Badge, Card, EmptyState, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { requireActiveProfile } from "@/lib/auth/dal";
import { listCandidates, listRegions, PAGE_SIZE } from "@/lib/candidates/queries";
import {
  candidatesHref,
  channelLabels,
  hasActiveFilters,
  needsRegionReview,
  normalizeText,
  parseCandidateFilters,
  regionStatusLabels,
} from "@/lib/candidates/rules";
import { listUnits } from "@/lib/panel/queries";

export const metadata: Metadata = { title: "Candidatos" };

export default function CandidatesPage({ searchParams }: PageProps<"/painel/candidatos">) {
  return (
    <Suspense fallback={<PageSkeleton blocks={4} />}>
      <Candidates searchParams={searchParams} />
    </Suspense>
  );
}

const inputClass = "w-full rounded-md border border-line bg-surface px-3 py-2 text-sm";
const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });

async function Candidates({ searchParams }: { searchParams: PageProps<"/painel/candidatos">["searchParams"] }) {
  const profile = await requireActiveProfile();
  const isGeneral = profile.role === "admin_geral";
  const params = await searchParams;
  const parsed = parseCandidateFilters(params);
  // Filtros só do admin geral: para os demais o RLS já limita à própria unidade.
  const filters = isGeneral ? parsed : { ...parsed, unit: null, duplicates: false };

  const [regions, { units }] = await Promise.all([listRegions(), listUnits()]);
  const unitId = filters.unit ? (units.find((unit) => unit.code === filters.unit)?.id ?? null) : null;
  const { items, total, failed } = await listCandidates({
    ...filters,
    normalizedQuery: normalizeText(filters.query),
    unitId,
  });
  const filtered = hasActiveFilters(filters);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Candidatos"
        description={
          isGeneral
            ? "Banco de talentos de toda a rede. Cada unidade vê só os candidatos liberados para ela."
            : `Candidatos liberados para a unidade ${profile.unit?.name ?? ""}: pela região de moradia ou cadastrados pela equipe.`
        }
        actions={
          <Link
            href="/painel/candidatos/novo"
            className="inline-flex rounded-md bg-tag px-4 py-2.5 text-sm font-bold text-tag-ink hover:brightness-95"
          >
            Cadastrar candidato
          </Link>
        }
      />

      <form method="get" role="search" aria-label="Filtrar candidatos" className="flex flex-col gap-3">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            <label className="sr-only" htmlFor="busca">
              Buscar por nome, e-mail ou telefone
            </label>
            <input
              id="busca"
              name="busca"
              type="search"
              defaultValue={filters.query}
              placeholder="Buscar por nome, e-mail ou telefone"
              className={inputClass}
            />
          </div>
          <button
            type="submit"
            className="rounded-md border border-line bg-surface px-4 py-2 text-sm font-bold hover:bg-line/40"
          >
            Filtrar
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="sr-only" htmlFor="regiao">
              Região
            </label>
            <select id="regiao" name="regiao" defaultValue={filters.region ?? ""} className={inputClass}>
              <option value="">Todas as regiões</option>
              {regions.map((region) => (
                <option key={region.id} value={region.id}>
                  {region.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="sr-only" htmlFor="origem">
              Origem
            </label>
            <select id="origem" name="origem" defaultValue={filters.channel ?? ""} className={inputClass}>
              <option value="">Todas as origens</option>
              <option value="upload">{channelLabels.upload}</option>
              <option value="whatsapp">{channelLabels.whatsapp}</option>
              <option value="email">{channelLabels.email}</option>
            </select>
          </div>
          <div>
            <label className="sr-only" htmlFor="periodo">
              Período de cadastro
            </label>
            <select id="periodo" name="periodo" defaultValue={filters.period ?? ""} className={inputClass}>
              <option value="">Qualquer data</option>
              <option value="7">Últimos 7 dias</option>
              <option value="30">Últimos 30 dias</option>
              <option value="90">Últimos 90 dias</option>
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
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" name="revisao" value="regiao" defaultChecked={filters.regionReview} className="size-4" />
            Só região a revisar
          </label>
          {isGeneral ? (
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" name="duplicatas" value="sim" defaultChecked={filters.duplicates} className="size-4" />
              Só possíveis duplicatas
            </label>
          ) : null}
        </div>
      </form>

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold" id="resultado">
          Resultado
        </h2>
        <p className="text-sm text-ink-soft" aria-live="polite">
          {total} {total === 1 ? "candidato" : "candidatos"}
          {filtered ? (
            <>
              {" · "}
              <Link href="/painel/candidatos" className="font-semibold text-ink underline underline-offset-4">
                Limpar filtros
              </Link>
            </>
          ) : null}
        </p>
      </div>

      {failed ? (
        <Notice tone="negative">Não foi possível carregar os candidatos. Recarregue a página.</Notice>
      ) : items.length ? (
        <Card>
          <ul aria-labelledby="resultado" className="divide-y divide-line">
            {items.map((item) => (
              <li key={item.id} className="relative flex flex-col gap-2 p-4 hover:bg-sunken/60 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <Link
                    href={`/painel/candidatos/${item.id}`}
                    className="font-semibold underline-offset-4 after:absolute after:inset-0 hover:underline"
                  >
                    {item.fullName}
                  </Link>
                  <p className="truncate text-sm text-ink-soft">
                    {[item.desiredPosition, item.email ?? item.phone].filter(Boolean).join(" · ") || "Sem contato informado"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  {needsRegionReview(item.regionStatus) ? (
                    <Badge tone="highlight">{regionStatusLabels[item.regionStatus]}</Badge>
                  ) : (
                    <Badge>{item.regionName}</Badge>
                  )}
                  {item.duplicateSuspect && isGeneral ? <Badge tone="negative">Possível duplicata</Badge> : null}
                  <span className="text-xs text-ink-soft">
                    {channelLabels[item.channel]} · {dateFormat.format(new Date(item.createdAt))}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <EmptyState title={filtered ? "Nenhum candidato com esses filtros." : "Nenhum candidato ainda."}>
          {filtered
            ? "Tente outra busca ou limpe os filtros."
            : "Cadastre o primeiro candidato. Os que chegarem pela região da unidade também aparecem aqui."}
        </EmptyState>
      )}

      {pages > 1 ? (
        <nav aria-label="Páginas" className="flex items-center justify-between gap-4 text-sm">
          {filters.page > 1 ? (
            <Link href={candidatesHref(filters, filters.page - 1)} className="font-semibold underline underline-offset-4">
              ← Anteriores
            </Link>
          ) : (
            <span />
          )}
          <span className="text-ink-soft">
            Página {Math.min(filters.page, pages)} de {pages}
          </span>
          {filters.page < pages ? (
            <Link href={candidatesHref(filters, filters.page + 1)} className="font-semibold underline underline-offset-4">
              Próximos →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}
