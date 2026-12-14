import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AutoRefresh } from "@/components/ai/auto-refresh";
import { JobStatus } from "@/components/ai/job-status";
import { MatchDetails } from "@/components/ai/match-details";
import { RequestAnalysis } from "@/components/ai/request-analysis";
import { ScoreBadge } from "@/components/ai/score";
import { MoveApplication } from "@/components/recruitment/move-application";
import { EditInterview, EvaluationForm, InterviewForm } from "@/components/recruitment/process-forms";
import { Badge, Card, Notice, PageHeader, PageSkeleton, SectionHeading } from "@/components/ui";
import { getApplicationAnalysis } from "@/lib/ai/queries";
import { isActiveJob, modelLabel } from "@/lib/ai/rules";
import { requireActiveProfile } from "@/lib/auth/dal";
import { isUuid } from "@/lib/candidates/rules";
import { getJob } from "@/lib/jobs/queries";
import { getApplicationProcess, getUnitTeam, listStagesForUnit } from "@/lib/recruitment/queries";
import {
  interviewStatusLabels,
  interviewStatusTone,
  outcomeLabels,
  outcomeTone,
  ratingLabels,
} from "@/lib/recruitment/rules";

export const metadata: Metadata = { title: "Candidatura" };

const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

export default function ApplicationPage({ params }: PageProps<"/painel/vagas/[id]/candidaturas/[applicationId]">) {
  return (
    <Suspense fallback={<PageSkeleton blocks={4} />}>
      <ApplicationDetail params={params} />
    </Suspense>
  );
}

type TimelineEvent = { key: string; at: string; title: string; detail?: string | null };

async function ApplicationDetail({ params }: { params: PageProps<"/painel/vagas/[id]/candidaturas/[applicationId]">["params"] }) {
  await requireActiveProfile();
  const { id, applicationId } = await params;
  if (!isUuid(id) || !isUuid(applicationId)) notFound();
  const [detail, analysis, process] = await Promise.all([
    getJob(id),
    getApplicationAnalysis(applicationId),
    getApplicationProcess(applicationId),
  ]);
  if (!detail || !analysis || analysis.application.job_id !== id) notFound();

  const { job } = detail;
  const { application, current, history } = analysis;
  const [stages, team] = await Promise.all([listStagesForUnit(application.unit_id), getUnitTeam(application.unit_id)]);
  const names = new Map(team.map((person) => [person.id, person.full_name]));
  const who = (personId: string | null) => (personId ? names.get(personId) ?? "Admin geral ou outra pessoa" : "Sistema");
  const active = isActiveJob(analysis.job?.status);
  const name = application.candidate?.full_name ?? "Candidato";
  const open = job.status !== "encerrada";
  const activeTeam = team.filter((person) => person.active);

  const timeline: TimelineEvent[] = [
    ...process.stages.map((event, index) => ({
      key: `etapa-${event.id}`,
      at: event.at,
      title:
        index === 0 && !event.from
          ? `${who(event.actorId)} adicionou à vaga, na etapa ${event.to ?? "inicial"}`
          : `${who(event.actorId)} moveu de ${event.from ?? "—"} para ${event.to ?? "—"}`,
      detail: event.reason ? `Motivo: ${event.reason}` : null,
    })),
    ...process.interviews.flatMap((interview) => [
      {
        key: `entrevista-${interview.id}`,
        at: interview.createdAt,
        title: `${who(interview.createdBy)} registrou uma entrevista (${interviewStatusLabels[interview.status].toLowerCase()})`,
        detail: interview.scheduledAt ? `Marcada para ${dateTime.format(new Date(interview.scheduledAt))}` : null,
      },
      ...(interview.conductedAt
        ? [{ key: `realizada-${interview.id}`, at: interview.conductedAt, title: "Entrevista realizada", detail: interview.summary }]
        : []),
    ]),
    ...process.evaluations.map((evaluation) => ({
      key: `avaliacao-${evaluation.id}`,
      at: evaluation.createdAt,
      title: `${who(evaluation.authorId)} avaliou com nota ${evaluation.rating}`,
      detail: evaluation.body,
    })),
    ...history.map((row) => ({
      key: `ia-${row.id}`,
      at: row.createdAt,
      title: row.status === "sucesso" && row.score != null ? `Comparação com apoio da IA: ${row.score} de 100` : "Comparação com a IA falhou",
      detail: modelLabel(row.model),
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <div className="flex flex-col gap-8">
      <AutoRefresh active={active} />
      <p className="text-sm">
        <Link href={`/painel/vagas/${id}`} className="font-semibold underline underline-offset-4">
          ← {job.title}
        </Link>
      </p>
      <PageHeader eyebrow={`Candidatura na vaga: ${job.title}`} title={name} />
      <div className="flex flex-wrap items-center gap-3">
        <Badge tone={application.stage ? outcomeTone[application.stage.outcome] : "neutral"}>
          {application.stage?.name ?? "Sem etapa"}
        </Badge>
        {application.candidate ? (
          <Link href={`/painel/candidatos/${application.candidate.id}`} className="text-sm font-semibold underline underline-offset-4">
            Abrir a ficha do candidato
          </Link>
        ) : null}
      </div>
      {process.failed || analysis.failed ? <Notice tone="negative">Parte da candidatura não carregou. Recarregue a página.</Notice> : null}
      {!open ? <Notice>Vaga encerrada: a candidatura fica como estava, para o histórico.</Notice> : null}

      <div className="grid items-start gap-8 lg:grid-cols-2">
        <section aria-labelledby="etapa" className="flex flex-col gap-4">
          <SectionHeading id="etapa">Etapa</SectionHeading>
          <Card className="flex flex-col gap-3 p-5">
            <p>
              Agora em <strong>{application.stage?.name ?? "nenhuma etapa"}</strong>
              {application.stage && application.stage.outcome !== "em_andamento"
                ? ` (${outcomeLabels[application.stage.outcome].toLowerCase()})`
                : ""}
              .
            </p>
            {open ? (
              <MoveApplication applicationId={application.id} currentStageId={application.stage_id} stages={stages} candidateName={name} />
            ) : null}
            <p className="text-xs text-ink-soft">Aprovar não encerra a vaga: quem encerra é uma pessoa, na página da vaga.</p>
          </Card>
        </section>

        <section aria-labelledby="avaliacoes" className="flex flex-col gap-4">
          <SectionHeading id="avaliacoes">Avaliações ({process.evaluations.length})</SectionHeading>
          <Card className="flex flex-col gap-4 p-5">
            {process.evaluations.length ? (
              <ul aria-label="Avaliações" className="divide-y divide-line">
                {process.evaluations.map((evaluation) => (
                  <li key={evaluation.id} className="py-3 first:pt-0">
                    <p className="font-semibold">{ratingLabels[evaluation.rating] ?? evaluation.rating}</p>
                    <p className="whitespace-pre-line [overflow-wrap:anywhere]">{evaluation.body}</p>
                    <p className="text-xs text-ink-soft">
                      {who(evaluation.authorId)} · {dateTime.format(new Date(evaluation.createdAt))}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-soft">Nenhuma avaliação ainda.</p>
            )}
            {application.candidate ? (
              <div className="border-t border-line pt-4">
                <EvaluationForm applicationId={application.id} candidateId={application.candidate.id} unitId={application.unit_id} />
              </div>
            ) : null}
          </Card>
        </section>
      </div>

      <section aria-labelledby="entrevistas" className="flex flex-col gap-4">
        <SectionHeading id="entrevistas" aside="O contato com o candidato é feito por uma pessoa">
          Entrevistas ({process.interviews.length})
        </SectionHeading>
        <Card className="flex flex-col gap-4 p-5">
          {process.interviews.length ? (
            <ul aria-label="Entrevistas" className="divide-y divide-line">
              {process.interviews.map((interview) => (
                <li key={interview.id} className="flex flex-col gap-2 py-3 first:pt-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={interviewStatusTone[interview.status]}>{interviewStatusLabels[interview.status]}</Badge>
                    <span className="text-sm">
                      {interview.scheduledAt ? `Marcada para ${dateTime.format(new Date(interview.scheduledAt))}` : "Sem data marcada"}
                      {interview.conductedAt ? ` · aconteceu em ${dateTime.format(new Date(interview.conductedAt))}` : ""}
                      {interview.interviewerId ? ` · com ${who(interview.interviewerId)}` : ""}
                    </span>
                  </div>
                  {interview.summary ? <p className="whitespace-pre-line [overflow-wrap:anywhere]">{interview.summary}</p> : null}
                  {open ? (
                    <EditInterview applicationId={application.id} unitId={application.unit_id} team={team} interview={interview} />
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-soft">Nenhuma entrevista registrada.</p>
          )}
          {open ? (
            <details className="border-t border-line pt-4">
              <summary className="cursor-pointer font-bold">Registrar entrevista</summary>
              <div className="mt-4">
                <InterviewForm applicationId={application.id} unitId={application.unit_id} team={activeTeam} />
              </div>
            </details>
          ) : null}
        </Card>
      </section>

      <JobStatus job={analysis.job} stale={analysis.job?.stale} />
      <section aria-labelledby="comparacao" className="flex flex-col gap-4">
        <SectionHeading id="comparacao">Comparação com a vaga</SectionHeading>
        <Card className="p-5">
          {current?.result ? (
            <>
              <MatchDetails result={current.result} />
              <p className="mt-4 text-xs text-ink-soft">
                {modelLabel(current.model)} · {current.promptVersion} · critérios {current.criteriaVersion} ·{" "}
                {dateTime.format(new Date(current.createdAt))}. A IA apoia; a decisão é sempre de uma pessoa.
              </p>
            </>
          ) : (
            <p className="text-sm text-ink-soft">{active ? "A comparação está em andamento." : "Ainda não há comparação com esta vaga."}</p>
          )}
          {!active && open ? (
            <div className="mt-5 border-t border-line pt-4">
              <RequestAnalysis type="compatibilidade" target={application.id} label={current ? "Comparar de novo" : "Comparar com a vaga"} />
            </div>
          ) : null}
        </Card>
      </section>

      {history.length ? (
        <section aria-labelledby="historico-analises" className="flex flex-col gap-4">
          <SectionHeading id="historico-analises" aside="Modelo, versão do prompt e dos critérios de cada análise">
            Histórico de análises
          </SectionHeading>
          <Card className="p-5">
            <ol aria-label="Histórico de análises" className="divide-y divide-line">
              {history.map((row) => (
                <li key={row.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-sm">
                    <time dateTime={row.createdAt} className="font-semibold tabular-nums">
                      {dateTime.format(new Date(row.createdAt))}
                    </time>
                    <span className="text-ink-soft">
                      {" "}· {modelLabel(row.model)} · {row.promptVersion}
                      {row.criteriaVersion ? ` · critérios ${row.criteriaVersion}` : ""}
                    </span>
                    {row.error ? <p className="text-offer">{row.error}</p> : null}
                  </div>
                  {row.status === "sucesso" && row.score != null ? (
                    <ScoreBadge score={row.score} />
                  ) : (
                    <Badge tone="negative">Falhou</Badge>
                  )}
                </li>
              ))}
            </ol>
          </Card>
        </section>
      ) : null}

      <section aria-labelledby="linha-do-tempo" className="flex flex-col gap-4">
        <SectionHeading id="linha-do-tempo" aside="Mais recente primeiro">
          Linha do tempo
        </SectionHeading>
        <Card className="p-5">
          {timeline.length ? (
            <ol aria-label="Linha do tempo da candidatura" className="flex flex-col gap-3">
              {timeline.map((event) => (
                <li key={event.key} className="grid gap-x-4 gap-y-0.5 text-sm sm:grid-cols-[9.5rem_minmax(0,1fr)]">
                  <time dateTime={event.at} className="text-ink-soft tabular-nums">
                    {dateTime.format(new Date(event.at))}
                  </time>
                  <div className="[overflow-wrap:anywhere]">
                    <p>{event.title}</p>
                    {event.detail ? <p className="whitespace-pre-line text-ink-soft">{event.detail}</p> : null}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-ink-soft">Nenhum registro.</p>
          )}
        </Card>
      </section>
    </div>
  );
}
