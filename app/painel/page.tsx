import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { UnitTag } from "@/components/panel/unit-tag";
import { MetricsSummary } from "@/components/recruitment/metrics-summary";
import { Badge, buttonClass, ButtonLink, EmptyState, Notice, PageHeader, PageSkeleton, SectionHeading, Stat } from "@/components/ui";
import { countInboundAttention } from "@/lib/inbound/queries";
import { requireActiveProfile } from "@/lib/auth/dal";
import { countCandidates } from "@/lib/candidates/queries";
import { countOpenJobsByUnit } from "@/lib/jobs/queries";
import { unitHref } from "@/lib/navigation";
import { listTeam, listUnits, summarizeTeam } from "@/lib/panel/queries";

export const metadata: Metadata = { title: "Painel" };

export default function PanelPage() {
  return (
    <Suspense fallback={<PageSkeleton blocks={6} />}>
      <Overview />
    </Suspense>
  );
}

/**
 * Entrada do painel. Responsável e RH vão direto para a própria unidade;
 * o admin geral vê a visão consolidada das seis unidades.
 */
async function Overview() {
  const profile = await requireActiveProfile();
  if (profile.role !== "admin_geral") {
    if (!profile.unit) redirect("/painel/sem-acesso");
    redirect(unitHref(profile.unit.code));
  }

  const [{ units, failed: unitsFailed }, { members, failed: teamFailed }, candidates, openJobs, inboundAttention] = await Promise.all([
    listUnits(),
    listTeam(),
    countCandidates(),
    countOpenJobsByUnit(),
    countInboundAttention(),
  ]);
  const totalOpenJobs = [...openJobs.values()].reduce((sum, count) => sum + count, 0);
  const activeMembers = members.filter((member) => member.active);
  const firstName = profile.fullName.split(" ")[0];

  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        eyebrow="Administrador geral · todas as unidades"
        title={`Olá, ${firstName}.`}
        description="Visão consolidada da rede. Cada unidade vê apenas os próprios dados; daqui você acompanha todas."
      />

      {unitsFailed || teamFailed || candidates.failed ? (
        <Notice tone="negative">Não foi possível carregar todos os dados. Recarregue a página.</Notice>
      ) : null}

      {inboundAttention ? (
        <Notice tone="negative">
          {inboundAttention === 1 ? "1 currículo recebido precisa" : `${inboundAttention} currículos recebidos precisam`} de atenção.{" "}
          <ButtonLink href="/painel/recebimentos" size="sm">
            Ver recebimentos
          </ButtonLink>
        </Notice>
      ) : null}

      <section aria-labelledby="resumo">
        <h2 id="resumo" className="sr-only">
          Resumo
        </h2>
        <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Unidades ativas" value={units.filter((unit) => unit.active).length} hint={`de ${units.length}`} />
          <Stat label="Usuários ativos" value={activeMembers.length} />
          <Stat label="Responsáveis" value={activeMembers.filter((member) => member.role === "admin_unidade").length} />
          <Stat label="Equipe de RH" value={activeMembers.filter((member) => member.role === "rh").length} />
        </dl>
      </section>

      <section aria-labelledby="talentos">
        <SectionHeading
          id="talentos"
          aside={
            <ButtonLink href="/painel/candidatos" size="sm">
              Abrir banco de talentos
            </ButtonLink>
          }
        >
          Vagas e banco de talentos
        </SectionHeading>
        <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat
            label="Vagas abertas"
            value={totalOpenJobs}
            hint={
              <ButtonLink href="/painel/vagas?situacao=aberta" size="sm">
                Ver vagas
              </ButtonLink>
            }
          />
          <Stat label="Candidatos" value={candidates.total} />
          <Stat
            label="Região a revisar"
            value={candidates.regionReview}
            hint={
              candidates.regionReview ? (
                <ButtonLink href="/painel/candidatos?revisao=regiao" size="sm">
                  Revisar
                </ButtonLink>
              ) : (
                "Nenhum pendente"
              )
            }
          />
          <Stat
            label="Possíveis duplicatas"
            value={candidates.duplicates}
            hint={
              candidates.duplicates ? (
                <ButtonLink href="/painel/candidatos?duplicatas=sim" size="sm">
                  Conferir
                </ButtonLink>
              ) : (
                "Nenhuma"
              )
            }
          />
        </dl>
      </section>

      <section aria-labelledby="unidades">
        <SectionHeading
          id="unidades"
          aside={
            <ButtonLink href="/painel/unidades" size="sm">
              Gerenciar unidades
            </ButtonLink>
          }
        >
          Unidades
        </SectionHeading>
        {units.length ? (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {units.map((unit) => {
              const team = summarizeTeam(members, unit.id);
              return (
                <li key={unit.id}>
                  <Link
                    href={unitHref(unit.code)}
                    className="group flex h-full flex-col gap-4 rounded-lg border border-line bg-surface p-4 transition hover:border-ink/40"
                  >
                    <UnitTag code={unit.code} name={unit.name} location={unit.location} />
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      {unit.active ? <Badge tone="positive">Ativa</Badge> : <Badge tone="negative">Desativada</Badge>}
                      {team.managers.length ? null : <Badge tone="highlight">Sem responsável</Badge>}
                    </div>
                    <dl className="grid grid-cols-3 gap-2 text-sm">
                      <div>
                        <dt className="text-ink-soft">Responsável</dt>
                        <dd className="truncate font-semibold">
                          {team.managers.map((manager) => manager.fullName).join(", ") || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-ink-soft">Equipe de RH</dt>
                        <dd className="font-semibold tabular-nums">{team.recruiters}</dd>
                      </div>
                      <div>
                        <dt className="text-ink-soft">Vagas abertas</dt>
                        <dd className="font-semibold tabular-nums">{openJobs.get(unit.id) ?? 0}</dd>
                      </div>
                    </dl>
                    <span className={`${buttonClass({ size: "sm" })} mt-auto self-start`}>
                      Abrir a unidade →
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title="Nenhuma unidade encontrada." />
        )}
      </section>

      <MetricsSummary unitId={null} title="Indicadores de recrutamento" href="/painel/indicadores" />
    </div>
  );
}
