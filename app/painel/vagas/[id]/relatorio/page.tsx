import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PrintButton } from "@/components/print-button";
import { MatchDetails } from "@/components/ai/match-details";
import { ScoreBadge } from "@/components/ai/score";
import { Badge, Card, PageHeader, PageSkeleton } from "@/components/ui";
import { getApplicationAnalysis, getApplicationScores } from "@/lib/ai/queries";
import { modelLabel } from "@/lib/ai/rules";
import { requireActiveProfile } from "@/lib/auth/dal";
import { isUuid } from "@/lib/candidates/rules";
import { getJob } from "@/lib/jobs/queries";
import { getProcessSummaries } from "@/lib/recruitment/queries";
import { educationLabels, jobStatusLabels } from "@/lib/jobs/rules";

export const metadata: Metadata = { title: "Relatório da vaga" };

const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

export default function JobReportPage({ params }: PageProps<"/painel/vagas/[id]/relatorio">) {
  return (
    <Suspense fallback={<PageSkeleton blocks={3} />}>
      <JobReport params={params} />
    </Suspense>
  );
}

/** Relatório inteligente da vaga (7.17): candidatos por compatibilidade, com resumo de cada análise. */
/** Momento da emissão, impresso no cabeçalho do relatório. */
function issuedAt() {
  return dateTime.format(new Date());
}

async function JobReport({ params }: { params: PageProps<"/painel/vagas/[id]/relatorio">["params"] }) {
  const profile = await requireActiveProfile();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const detail = await getJob(id);
  if (!detail) notFound();
  const { job } = detail;

  const ids = detail.applications.map((application) => application.id);
  const [scores, summaries] = await Promise.all([getApplicationScores(ids), getProcessSummaries(ids)]);
  // Funil da vaga (9.11): quantas candidaturas estão em cada etapa agora.
  const funnel = [...detail.applications.reduce((map, application) => {
    const key = application.stage?.name ?? "Sem etapa";
    const item = map.get(key) ?? { name: key, position: application.stage?.position ?? 999, total: 0 };
    return map.set(key, { ...item, total: item.total + 1 });
  }, new Map<string, { name: string; position: number; total: number }>()).values()].sort((a, b) => a.position - b.position);
  const analyses = await Promise.all(detail.applications.map((application) => getApplicationAnalysis(application.id)));
  const rows = detail.applications
    .map((application, index) => ({ application, analysis: analyses[index], score: scores.get(application.id)?.score ?? null }))
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  const analyzed = rows.filter((row) => row.analysis?.current?.result);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/painel/vagas/${id}`} className="text-sm font-semibold underline underline-offset-4">
          ← Voltar para a vaga
        </Link>
        <PrintButton />
      </div>
      <p className="hidden border-b border-line pb-2 text-xs text-ink-soft print:block">
        SuperRH Intelligence · Emitido em {issuedAt()} por {profile.fullName} · Documento interno e confidencial: contém dados
        pessoais de candidatos.
      </p>
      <PageHeader
        eyebrow={[job.position?.name, job.unit ? `Unidade ${job.unit.code} · ${job.unit.name}` : null].filter(Boolean).join(" · ")}
        title={`Relatório: ${job.title}`}
        description={`Situação: ${jobStatusLabels[job.status]}. ${rows.length} ${rows.length === 1 ? "candidato" : "candidatos"}, ${analyzed.length} com análise. Escolaridade mínima: ${job.education_level ? educationLabels[job.education_level] : "não exigida"}.`}
      />
      <p className="rounded-md border border-line bg-sunken p-3 text-sm">
        A compatibilidade é calculada pelo sistema a partir da avaliação da IA, com pesos fixos (versão v1). Ela organiza a leitura dos
        currículos e nunca decide contratação ou rejeição.
      </p>

      {funnel.length ? (
        <Card className="break-inside-avoid p-5">
          <h2 className="mb-3 text-lg font-bold">Funil</h2>
          <ol aria-label="Candidaturas por etapa" className="flex flex-wrap gap-x-6 gap-y-2">
            {funnel.map((stage) => (
              <li key={stage.name}>
                <span className="text-ink-soft">{stage.name}:</span> <strong className="tabular-nums">{stage.total}</strong>
              </li>
            ))}
          </ol>
        </Card>
      ) : null}

      <Card className="break-inside-avoid p-5">
        <h2 className="mb-3 text-lg font-bold">Resumo</h2>
        <ol className="divide-y divide-line">
          {rows.map(({ application, score }, index) => (
            <li key={application.id} className="flex items-center justify-between gap-3 py-2">
              <span>
                <span className="mr-2 tabular-nums text-ink-soft">{index + 1}.</span>
                {/* Só quem tem análise tem quadro de detalhes abaixo para onde ir. */}
                {score != null ? (
                  <a href={`#c-${application.id}`} className="font-semibold underline underline-offset-4 print:no-underline">
                    {application.candidate?.full_name ?? "Candidato"}
                  </a>
                ) : (
                  <span className="font-semibold">{application.candidate?.full_name ?? "Candidato"}</span>
                )}
              </span>
              <span className="flex flex-wrap items-center justify-end gap-2 text-sm">
                <Badge>{application.stage?.name ?? "Sem etapa"}</Badge>
                {(() => {
                  const summary = summaries.get(application.id);
                  return summary ? (
                    <span className="text-ink-soft">
                      {summary.average != null ? `Avaliação ${summary.average.toLocaleString("pt-BR")} (${summary.ratings})` : "Sem avaliação"}
                      {summary.done ? ` · ${summary.done} entrevista(s)` : ""}
                    </span>
                  ) : null;
                })()}
                {score != null ? <ScoreBadge score={score} /> : <span className="text-ink-soft">Sem análise</span>}
              </span>
            </li>
          ))}
        </ol>
      </Card>

      {analyzed.map(({ application, analysis }) => (
        <Card key={application.id} id={`c-${application.id}`} className="scroll-mt-6 break-inside-avoid p-5">
          <h2 className="mb-4 text-lg font-bold">{application.candidate?.full_name ?? "Candidato"}</h2>
          <MatchDetails result={analysis!.current!.result!} compact />
          <p className="mt-3 text-xs text-ink-soft">
            {modelLabel(analysis!.current!.model)} · {dateTime.format(new Date(analysis!.current!.createdAt))}
          </p>
        </Card>
      ))}
    </div>
  );
}
