import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { UnitTag } from "@/components/panel/unit-tag";
import { MetricsSummary } from "@/components/recruitment/metrics-summary";
import { Badge, Card, EmptyState, Notice, PageSkeleton, SectionHeading, Stat } from "@/components/ui";
import { requireActiveProfile } from "@/lib/auth/dal";
import { roleLabels } from "@/lib/auth/roles";
import { countAvailableForUnit } from "@/lib/candidates/queries";
import { listUnitJobs } from "@/lib/jobs/queries";
import { jobStatusLabels, jobStatusTone } from "@/lib/jobs/rules";
import { isUnitCode } from "@/lib/navigation";
import { getUnitByCode, listTeam, summarizeTeam } from "@/lib/panel/queries";

export const metadata: Metadata = { title: "Unidade" };

export default function UnitPage({ params }: PageProps<"/painel/unidades/[codigo]">) {
  return (
    <Suspense fallback={<PageSkeleton blocks={3} />}>
      <UnitEnvironment params={params} />
    </Suspense>
  );
}

/**
 * Ambiente da unidade. O RLS decide quem vê: admin geral vê qualquer unidade;
 * responsável e RH, só a própria. Unidade inexistente e unidade sem acesso
 * dão a mesma resposta (404), para não revelar o que existe.
 */
async function UnitEnvironment({ params }: { params: PageProps<"/painel/unidades/[codigo]">["params"] }) {
  const profile = await requireActiveProfile();
  const { codigo } = await params;
  if (!isUnitCode(codigo)) notFound();

  const unit = await getUnitByCode(codigo);
  if (!unit) notFound();

  const isGeneral = profile.role === "admin_geral";
  const seesTeam = profile.role !== "rh";
  const { members, failed } = seesTeam ? await listTeam() : { members: [], failed: false };
  const team = summarizeTeam(members, unit.id);
  const unitMembers = members.filter((member) => member.unitId === unit.id);
  const [availableCandidates, unitJobs] = await Promise.all([countAvailableForUnit(unit.id), listUnitJobs(unit.id)]);
  const jobsLink = isGeneral ? `/painel/vagas?unidade=${unit.code}` : "/painel/vagas";
  const candidatesLink = isGeneral ? `/painel/candidatos?unidade=${unit.code}` : "/painel/candidatos";

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-4">
        {isGeneral ? (
          <Link href="/painel" className="text-sm font-semibold text-ink-soft underline-offset-4 hover:underline">
            ← Visão geral
          </Link>
        ) : null}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="sr-only">
            Unidade {unit.code} · {unit.name}
          </h1>
          <UnitTag code={unit.code} name={unit.name} location={unit.location} size="lg" />
          <div className="flex flex-wrap gap-2">
            {unit.active ? <Badge tone="positive">Ativa</Badge> : <Badge tone="negative">Desativada</Badge>}
            <Badge>
              {roleLabels[profile.role]}
              {isGeneral ? " · todas as unidades" : null}
            </Badge>
          </div>
        </div>
      </div>

      {failed ? <Notice tone="negative">Não foi possível carregar a equipe. Recarregue a página.</Notice> : null}

      {seesTeam ? (
        <section aria-labelledby="equipe">
          <SectionHeading
            id="equipe"
            aside={
              <Link
                href={isGeneral ? `/painel/usuarios?unidade=${unit.code}` : "/painel/usuarios"}
                className="font-semibold text-ink underline underline-offset-4"
              >
                Gerenciar equipe
              </Link>
            }
          >
            Equipe
          </SectionHeading>
          <dl className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Stat label="Pessoas ativas" value={team.active} />
            <Stat label="Equipe de RH" value={team.recruiters} />
            <Stat label="Acessos desativados" value={team.inactive} />
          </dl>
          {unitMembers.length ? (
            <Card>
              <ul className="divide-y divide-line">
                {unitMembers.map((member) => (
                  <li key={member.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <div className={`min-w-0 ${member.active ? "" : "opacity-60"}`}>
                      <p className="truncate font-semibold">
                        {member.fullName}
                        {member.id === profile.id ? <span className="font-normal text-ink-soft"> (você)</span> : null}
                      </p>
                      <p className="truncate text-sm text-ink-soft">{member.email}</p>
                    </div>
                    <div className="flex gap-2">
                      <Badge tone={member.role === "admin_unidade" ? "highlight" : "neutral"}>
                        {roleLabels[member.role]}
                      </Badge>
                      {member.active ? null : <Badge tone="negative">Desativado</Badge>}
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          ) : (
            <EmptyState
              title="Ninguém na equipe desta unidade ainda."
              action={
                <Link
                  href="/painel/usuarios"
                  className="inline-flex rounded-md bg-tag px-4 py-2 text-sm font-bold text-tag-ink hover:brightness-95"
                >
                  Convidar a equipe
                </Link>
              }
            >
              Convide o responsável e a equipe de RH pela tela de usuários.
            </EmptyState>
          )}
        </section>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section aria-labelledby="vagas">
          <SectionHeading
            id="vagas"
            aside={
              <Link href={jobsLink} className="font-semibold text-ink underline underline-offset-4">
                Ver todas
              </Link>
            }
          >
            Vagas
          </SectionHeading>
          {unitJobs.length ? (
            <Card>
              <ul className="divide-y divide-line">
                {unitJobs.map((job) => (
                  <li key={job.id} className="flex items-center justify-between gap-3 p-4">
                    <Link href={`/painel/vagas/${job.id}`} className="min-w-0 truncate font-semibold underline-offset-4 hover:underline">
                      {job.title}
                    </Link>
                    <span className="flex shrink-0 items-center gap-2 text-xs text-ink-soft">
                      {job.applications} cand.
                      <Badge tone={jobStatusTone[job.status]}>{jobStatusLabels[job.status]}</Badge>
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : (
            <EmptyState title="Nenhuma vaga em andamento.">
              <Link href="/painel/vagas/nova" className="font-semibold underline underline-offset-4">
                Criar uma vaga
              </Link>{" "}
              para a unidade.
            </EmptyState>
          )}
        </section>
        <section aria-labelledby="talentos">
          <SectionHeading id="talentos">Banco de talentos</SectionHeading>
          {availableCandidates ? (
            <div className="flex flex-col gap-3">
              <dl>
                <Stat
                  label="Candidatos disponíveis"
                  value={availableCandidates}
                  tone={availableCandidates > 0 ? "positive" : "neutral"}
                  hint="Pela região de moradia ou cadastrados pela equipe"
                />
              </dl>
              <Link href={candidatesLink} className="text-sm font-semibold underline underline-offset-4">
                Ver candidatos da unidade
              </Link>
            </div>
          ) : (
            <EmptyState title="Nenhum candidato disponível para a unidade.">
              Candidatos chegam pela região de moradia ligada à unidade ou pelo{" "}
              <Link href="/painel/candidatos/novo" className="font-semibold underline underline-offset-4">
                cadastro manual
              </Link>
              .
            </EmptyState>
          )}
        </section>
      </div>

      <MetricsSummary
        unitId={unit.id}
        title="Indicadores da unidade"
        href={profile.role === "admin_geral" ? `/painel/indicadores?unidade=${unit.code}` : "/painel/indicadores"}
      />
    </div>
  );
}
