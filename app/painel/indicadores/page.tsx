import type { Metadata } from "next";
import { Suspense } from "react";

import { PrintButton } from "@/components/print-button";
import { MetricsView } from "@/components/recruitment/metrics-view";
import { Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { requireActiveProfile } from "@/lib/auth/dal";
import { getMetrics } from "@/lib/recruitment/queries";
import { periods } from "@/lib/recruitment/rules";
import { metricsScope } from "@/lib/recruitment/scope";

export const metadata: Metadata = { title: "Indicadores" };

const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

function issuedAt() {
  return dateTime.format(new Date());
}

const inputClass = "w-full rounded-md border border-line bg-paper px-3 py-2 text-sm";

export default function MetricsPage({ searchParams }: PageProps<"/painel/indicadores">) {
  return (
    <Suspense fallback={<PageSkeleton blocks={4} />}>
      <Metrics searchParams={searchParams} />
    </Suspense>
  );
}

/** Indicadores (9.9, 9.10, 9.13; D-57). Também é o relatório consolidado para imprimir. */
async function Metrics({ searchParams }: { searchParams: PageProps<"/painel/indicadores">["searchParams"] }) {
  const profile = await requireActiveProfile();
  const scope = await metricsScope(profile, await searchParams);
  const isGeneral = profile.role === "admin_geral";
  const { metrics, failed } = await getMetrics(scope.unit?.id ?? null, scope.since);
  const query = new URLSearchParams({ periodo: scope.period, ...(isGeneral && scope.unit ? { unidade: scope.unit.code } : {}) });

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow={scope.label}
        title="Indicadores de recrutamento"
        description={`${scope.periodLabel}. Contam as vagas criadas no período e tudo o que pertence a elas. Só números: nenhum dado pessoal de candidato.`}
      />
      <p className="hidden border-b border-line pb-2 text-xs text-ink-soft print:block">
        SuperRH Intelligence · Emitido em {issuedAt()} por {profile.fullName} · Documento interno.
      </p>

      <form method="get" aria-label="Filtrar indicadores" className="flex flex-wrap items-end gap-3 print:hidden">
        {isGeneral ? (
          <div className="flex min-w-56 flex-col gap-1.5">
            <label htmlFor="unidade" className="text-sm font-semibold">
              Unidade
            </label>
            <select id="unidade" name="unidade" defaultValue={scope.unit?.code ?? ""} className={inputClass}>
              <option value="">Todas (consolidado)</option>
              {scope.units.map((unit) => (
                <option key={unit.id} value={unit.code}>
                  {unit.code} · {unit.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <div className="flex min-w-48 flex-col gap-1.5">
          <label htmlFor="periodo" className="text-sm font-semibold">
            Período
          </label>
          <select id="periodo" name="periodo" defaultValue={scope.period} className={inputClass}>
            {periods.map((period) => (
              <option key={period.value} value={period.value}>
                {period.label}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="rounded-md border border-line bg-paper px-4 py-2 text-sm font-bold hover:bg-line/40">
          Ver indicadores
        </button>
        <div className="ml-auto flex flex-wrap gap-2">
          <a
            href={`/painel/indicadores/csv?${query}`}
            className="inline-flex items-center rounded-md border border-line bg-paper px-4 py-2.5 text-sm font-bold hover:bg-line/40"
          >
            Baixar CSV (só números)
          </a>
          <PrintButton />
        </div>
      </form>

      {failed ? <Notice tone="negative">Não foi possível calcular os indicadores. Recarregue a página.</Notice> : null}
      <MetricsView metrics={metrics} showOrigin={isGeneral && !scope.unit} />
    </div>
  );
}
