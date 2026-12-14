import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AutoRefresh } from "@/components/ai/auto-refresh";
import { QueueBadge, ScoreBadge } from "@/components/ai/score";
import { Badge, Card, EmptyState, Notice, PageHeader, PageSkeleton, SectionHeading } from "@/components/ui";
import { getApplicationScores } from "@/lib/ai/queries";
import { isActiveJob } from "@/lib/ai/rules";
import { requireActiveProfile } from "@/lib/auth/dal";
import { isUuid } from "@/lib/candidates/rules";
import { getJob, getJobHistory, searchCandidatesForJob } from "@/lib/jobs/queries";
import { closeReasonLabels, educationLabels, jobStatusLabels, jobStatusTone } from "@/lib/jobs/rules";
import { listStagesForUnit } from "@/lib/recruitment/queries";
import { outcomeTone } from "@/lib/recruitment/rules";
import { MoveApplication } from "@/components/recruitment/move-application";

import { AddApplication, RemoveApplication } from "./application-actions";
import { JobStatusControls } from "./job-status-controls";

export const metadata: Metadata = { title: "Vaga" };

export default function JobPage({ params, searchParams }: PageProps<"/painel/vagas/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton blocks={4} />}>
      <JobDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });

const dateTimeFormat = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

const notices: Record<string, string> = {
  publicada: "Vaga publicada. Agora adicione candidatos liberados para a unidade.",
  rascunho: "Rascunho salvo. Publique quando estiver pronta para receber candidatos.",
  atualizada: "Vaga atualizada.",
};

function first(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

async function JobDetail({
  params,
  searchParams,
}: {
  params: PageProps<"/painel/vagas/[id]">["params"];
  searchParams: PageProps<"/painel/vagas/[id]">["searchParams"];
}) {
  const profile = await requireActiveProfile();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!isUuid(id)) notFound();

  const detail = await getJob(id);
  if (!detail) notFound();
  const { job, names } = detail;
  const search = first(query.buscar).trim().slice(0, 80);
  const isOpen = job.status === "aberta";
  const isGeneral = profile.role === "admin_geral";
  const [suggestions, history, scores, stages] = await Promise.all([
    isOpen ? searchCandidatesForJob({ jobId: job.id, unitId: job.unit_id, query: search }) : Promise.resolve([]),
    isGeneral ? getJobHistory(job.id) : Promise.resolve(null),
    getApplicationScores(detail.applications.map((application) => application.id)),
    listStagesForUnit(job.unit_id),
  ]);
  // Maior compatibilidade primeiro; sem análise no fim (a ordem é apoio, não decisão).
  const applications = [...detail.applications].sort(
    (a, b) => (scores.get(b.id)?.score ?? -1) - (scores.get(a.id)?.score ?? -1),
  );
  // Funil (9.2): grupos na ordem das etapas; etapa desativada com gente dentro continua aparecendo.
  const groups = [
    ...stages.map((stage) => ({ id: stage.id, name: stage.name, outcome: stage.outcome, position: stage.position })),
    ...applications
      .filter((application) => !stages.some((stage) => stage.id === application.stage_id))
      .map((application) => ({
        id: application.stage_id ?? "sem-etapa",
        name: application.stage?.name ?? "Sem etapa",
        outcome: application.stage?.outcome ?? ("em_andamento" as const),
        position: application.stage?.position ?? 999,
      })),
  ]
    .filter((group, index, all) => all.findIndex((other) => other.id === group.id) === index)
    .sort((a, b) => a.position - b.position)
    .map((group) => ({ ...group, items: applications.filter((application) => (application.stage_id ?? "sem-etapa") === group.id) }));
  const canMove = job.status !== "encerrada";
  const analyzing = [...scores.values()].some((item) => isActiveJob(item.job?.status));
  const notice = notices[first(query.vaga)];

  return (
    <div className="flex flex-col gap-8">
      <p className="text-sm">
        <Link href="/painel/vagas" className="font-semibold underline underline-offset-4">
          ← Vagas
        </Link>
      </p>
      {notice ? <Notice>{notice}</Notice> : null}
      {detail.failed ? <Notice tone="negative">Parte da vaga não carregou. Recarregue a página.</Notice> : null}

      <PageHeader
        eyebrow={[job.position?.name ?? "Sem cargo", job.unit ? `Unidade ${job.unit.code} · ${job.unit.name}` : null].filter(Boolean).join(" · ")}
        title={job.title}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={jobStatusTone[job.status]}>{jobStatusLabels[job.status]}</Badge>
        <span className="text-sm text-ink-soft">
          Criada em {dateFormat.format(new Date(job.created_at))}
          {job.created_by ? ` por ${names.get(job.created_by) ?? "outra pessoa"}` : ""}
          {job.opened_at ? ` · aberta em ${dateFormat.format(new Date(job.opened_at))}` : ""}
          {job.closed_at ? ` · encerrada em ${dateFormat.format(new Date(job.closed_at))}` : ""}
        </span>
      </div>

      {job.status === "encerrada" && job.close_reason ? (
        <Notice>
          <strong>{closeReasonLabels[job.close_reason]}.</strong>
          {job.close_note ? ` ${job.close_note}` : ""} Vaga encerrada não muda; para abrir de novo, duplique.
        </Notice>
      ) : null}

      <JobStatusControls jobId={job.id} status={job.status} />

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section aria-labelledby="descricao" className="flex flex-col gap-4">
          <SectionHeading id="descricao">Descrição e requisitos</SectionHeading>
          <Card className="flex flex-col gap-5 p-5">
            <div>
              <h3 className="text-sm font-semibold text-ink-soft">Descrição da função</h3>
              <p className="mt-1 whitespace-pre-line">{job.description || "Não informada."}</p>
            </div>
            <ItemList title="Requisitos obrigatórios" items={job.required_requirements} />
            <ItemList title="Requisitos desejáveis" items={job.desired_requirements} />
            <ItemList title="Competências" items={job.competencies} />
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm font-semibold text-ink-soft">Escolaridade mínima</dt>
                <dd>{job.education_level ? educationLabels[job.education_level] : "Não exigida"}</dd>
              </div>
              <div>
                <dt className="text-sm font-semibold text-ink-soft">Experiência</dt>
                <dd>{job.experience || "Não exigida"}</dd>
              </div>
            </dl>
          </Card>
        </section>

        <section aria-labelledby="candidatos-vaga" className="flex flex-col gap-4">
          <AutoRefresh active={analyzing} />
          <SectionHeading
            id="candidatos-vaga"
            aside={
              applications.length ? (
                <Link href={`/painel/vagas/${job.id}/relatorio`} className="font-semibold text-ink underline underline-offset-4">
                  Relatório da vaga
                </Link>
              ) : undefined
            }
          >
            Candidatos na vaga ({applications.length})
          </SectionHeading>
          <Card className="p-5">
            {applications.length ? (
              <p className="mb-3 text-xs text-ink-soft">
                Ordenados pela compatibilidade calculada com apoio da IA. A nota orienta a leitura; a decisão é sempre de uma pessoa.
              </p>
            ) : null}
            {applications.length ? (
              <>
                <ol aria-label="Funil da vaga" className="mb-4 flex flex-wrap gap-2">
                  {groups.map((group) => (
                    <li key={group.id}>
                      <Badge tone={group.items.length ? outcomeTone[group.outcome] : "neutral"}>
                        {group.name}: {group.items.length}
                      </Badge>
                    </li>
                  ))}
                </ol>
                <div className="flex flex-col gap-5">
                  {groups
                    .filter((group) => group.items.length)
                    .map((group) => (
                      <section key={group.id} aria-label={`Etapa ${group.name}`}>
                        <h3 className="mb-1 text-sm font-bold text-ink-soft">
                          {group.name} ({group.items.length})
                        </h3>
                        <ul aria-label={`Candidatos em ${group.name}`} className="divide-y divide-line">
                          {group.items.map((application) => {
                            const name = application.candidate?.full_name ?? "Candidato";
                            const item = scores.get(application.id);
                            return (
                              <li key={application.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
                                <div className="min-w-0">
                                  {application.candidate ? (
                                    <Link href={`/painel/candidatos/${application.candidate.id}`} className="font-semibold underline-offset-4 hover:underline">
                                      {name}
                                    </Link>
                                  ) : (
                                    <span className="font-semibold">{name}</span>
                                  )}
                                  <p className="text-sm text-ink-soft">
                                    Adicionado em {dateFormat.format(new Date(application.created_at))}
                                    {application.created_by ? ` por ${names.get(application.created_by) ?? "outra pessoa"}` : ""}
                                  </p>
                                  <div className="mt-1 flex flex-wrap items-center gap-2">
                                    {item?.score != null ? <ScoreBadge score={item.score} ceiling={item.ceiling} /> : null}
                                    {item?.job && (item.score == null || isActiveJob(item.job.status) || item.job.status === "erro") ? (
                                      <QueueBadge status={item.job.status} />
                                    ) : null}
                                    <Link
                                      href={`/painel/vagas/${job.id}/candidaturas/${application.id}`}
                                      className="text-sm font-semibold underline underline-offset-4"
                                    >
                                      Abrir candidatura<span className="sr-only"> de {name}</span>
                                    </Link>
                                  </div>
                                </div>
                                <div className="flex flex-wrap items-start gap-2">
                                  {canMove ? (
                                    <MoveApplication
                                      compact
                                      applicationId={application.id}
                                      currentStageId={application.stage_id}
                                      stages={stages}
                                      candidateName={name}
                                    />
                                  ) : null}
                                  {canMove ? <RemoveApplication applicationId={application.id} candidateName={name} /> : null}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    ))}
                </div>
              </>
            ) : (
              <p className="text-sm text-ink-soft">Nenhum candidato nesta vaga ainda.</p>
            )}
            {!canMove && applications.length ? (
              <p className="mt-4 text-xs text-ink-soft">Vaga encerrada: as etapas ficam como estavam, para o histórico.</p>
            ) : null}
          </Card>

          {isOpen ? (
            <Card className="flex flex-col gap-4 p-5">
              <h3 className="font-bold">Adicionar candidatos</h3>
              <form method="get" role="search" aria-label="Buscar candidatos para a vaga" className="flex gap-2">
                <label className="sr-only" htmlFor="buscar">
                  Buscar candidato liberado para a unidade
                </label>
                <input
                  id="buscar"
                  name="buscar"
                  type="search"
                  defaultValue={search}
                  placeholder="Nome, e-mail ou telefone"
                  className="w-full rounded-md border border-line bg-paper px-3 py-2 text-sm"
                />
                <button type="submit" className="rounded-md border border-line bg-paper px-4 py-2 text-sm font-bold hover:bg-line/40">
                  Buscar
                </button>
              </form>
              {suggestions.length ? (
                <ul aria-label="Candidatos disponíveis" className="divide-y divide-line">
                  {suggestions.map((candidate) => (
                    <li key={candidate.id} className="flex items-center justify-between gap-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{candidate.fullName}</p>
                        <p className="truncate text-sm text-ink-soft">
                          {[candidate.desiredPosition, candidate.regionName].filter(Boolean).join(" · ") || "Sem cargo pretendido"}
                        </p>
                      </div>
                      <AddApplication jobId={job.id} unitId={job.unit_id} candidate={candidate} />
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title={search ? "Nenhum candidato encontrado." : "Nenhum candidato disponível."}>
                  Aparecem aqui os candidatos liberados para a unidade que ainda não estão na vaga.
                </EmptyState>
              )}
            </Card>
          ) : job.status !== "encerrada" ? (
            <Notice>
              {job.status === "rascunho" ? "Publique a vaga para adicionar candidatos." : "Vaga pausada: reabra para adicionar candidatos."}
            </Notice>
          ) : null}
        </section>
      </div>

      {history ? (
        <section aria-labelledby="historico-vaga" className="flex flex-col gap-4">
          <SectionHeading id="historico-vaga" aside="Visível só para o admin geral">
            Histórico da vaga
          </SectionHeading>
          <Card className="p-5">
            {history.failed ? (
              <p className="text-sm text-offer">Não foi possível carregar o histórico. Recarregue a página.</p>
            ) : history.events.length ? (
              <ol aria-label="Histórico da vaga" className="flex flex-col gap-3">
                {history.events.map((event) => (
                  <li key={event.id} className="grid gap-x-4 gap-y-0.5 text-sm sm:grid-cols-[9.5rem_minmax(0,1fr)]">
                    <time dateTime={event.at} className="text-ink-soft tabular-nums">
                      {dateTimeFormat.format(new Date(event.at))}
                    </time>
                    <p className="[overflow-wrap:anywhere]">
                      <strong>{event.actor}</strong> {event.text}
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-ink-soft">Nenhum registro.</p>
            )}
          </Card>
        </section>
      ) : null}
    </div>
  );
}

function ItemList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-ink-soft">{title}</h3>
      {items.length ? (
        <ul className="mt-1 list-disc pl-5">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-1">Nenhum.</p>
      )}
    </div>
  );
}
