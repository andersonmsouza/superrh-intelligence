import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PrintButton } from "@/components/print-button";
import { Card, PageHeader, PageSkeleton } from "@/components/ui";
import { getCandidateAi } from "@/lib/ai/queries";
import { requireActiveProfile } from "@/lib/auth/dal";
import { getCandidate } from "@/lib/candidates/queries";
import { isUuid } from "@/lib/candidates/rules";
import { listCandidateApplications } from "@/lib/jobs/queries";
import { educationLabels, jobStatusLabels } from "@/lib/jobs/rules";
import { getProcessSummaries } from "@/lib/recruitment/queries";

export const metadata: Metadata = { title: "Relatório do candidato" };

const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
const dateOnly = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });

function issuedAt() {
  return dateTime.format(new Date());
}

export default function CandidateReportPage({ params }: PageProps<"/painel/candidatos/[id]/relatorio">) {
  return (
    <Suspense fallback={<PageSkeleton blocks={3} />}>
      <CandidateReport params={params} />
    </Suspense>
  );
}

/**
 * Relatório do candidato para imprimir (9.12). Mostra só o que o RLS deixa a
 * pessoa ver: processos e observações das unidades dela. Anotações privadas não entram.
 */
async function CandidateReport({ params }: { params: PageProps<"/painel/candidatos/[id]/relatorio">["params"] }) {
  const profile = await requireActiveProfile();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const sheet = await getCandidate(id);
  if (!sheet) notFound();
  const { candidate, resumes, notes, names } = sheet;
  const currentResumeId = resumes.find((resume) => resume.is_current)?.id ?? null;
  const [applications, ai] = await Promise.all([listCandidateApplications(id), getCandidateAi(id, currentResumeId)]);
  const summaries = await getProcessSummaries(applications.map((application) => application.id));
  const data = ai.approved?.data ?? ai.extraction?.dados ?? null;
  const observations = notes.filter((note) => note.kind === "observacao");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/painel/candidatos/${id}`} className="text-sm font-semibold underline underline-offset-4">
          ← Voltar para a ficha
        </Link>
        <PrintButton />
      </div>
      <p className="hidden border-b border-line pb-2 text-xs text-ink-soft print:block">
        SuperRH Intelligence · Emitido em {issuedAt()} por {profile.fullName} · Documento interno e confidencial: contém dados
        pessoais do candidato.
      </p>
      <PageHeader eyebrow={candidate.desired_position ?? "Cargo pretendido não informado"} title={`Relatório: ${candidate.full_name ?? "Sem nome"}`} />

      <Card className="break-inside-avoid p-5">
        <h2 className="mb-3 text-lg font-bold">Dados de contato</h2>
        <dl className="grid gap-3 sm:grid-cols-3">
          <div>
            <dt className="text-sm font-semibold text-ink-soft">E-mail</dt>
            <dd className="[overflow-wrap:anywhere]">{candidate.email ?? "Não informado"}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-ink-soft">Telefone</dt>
            <dd>{candidate.phone ?? "Não informado"}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-ink-soft">Região</dt>
            <dd>{candidate.region?.name ?? candidate.region_declared ?? "Não informada"}</dd>
          </div>
        </dl>
      </Card>

      <Card className="break-inside-avoid p-5">
        <h2 className="mb-3 text-lg font-bold">Perfil do currículo</h2>
        {data ? (
          <div className="flex flex-col gap-3">
            {data.resumo ? <p>{data.resumo}</p> : null}
            <p>
              <span className="font-semibold text-ink-soft">Escolaridade: </span>
              {data.escolaridade.nivel ? educationLabels[data.escolaridade.nivel] : data.escolaridade.descricao ?? "Não informada"}
            </p>
            {data.experiencias.length ? (
              <div>
                <h3 className="font-semibold text-ink-soft">Experiências</h3>
                <ul className="list-disc pl-5">
                  {data.experiencias.map((exp, index) => (
                    <li key={index}>
                      {[exp.cargo, exp.empresa].filter(Boolean).join(" · ") || "Experiência"}
                      {exp.inicio || exp.fim ? ` (${exp.inicio ?? "?"} a ${exp.fim ?? "atual"})` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {data.competencias.length ? (
              <p>
                <span className="font-semibold text-ink-soft">Competências: </span>
                {data.competencias.map((item) => item.valor).join(", ")}
              </p>
            ) : null}
            <p className="text-xs text-ink-soft">
              {ai.approved ? "Perfil aprovado por uma pessoa." : "Leitura da IA ainda não revisada por uma pessoa."}
            </p>
          </div>
        ) : (
          <p className="text-sm text-ink-soft">O currículo ainda não foi lido pela IA.</p>
        )}
      </Card>

      <Card className="break-inside-avoid p-5">
        <h2 className="mb-3 text-lg font-bold">Processos seletivos</h2>
        {applications.length ? (
          <ul className="divide-y divide-line">
            {applications.map((application) => {
              const summary = summaries.get(application.id);
              return (
                <li key={application.id} className="py-2">
                  <p className="font-semibold">
                    {application.job?.title ?? "Vaga"}
                    {application.unit ? <span className="font-normal text-ink-soft"> · Unidade {application.unit.code}</span> : null}
                  </p>
                  <p className="text-sm text-ink-soft">
                    Etapa: {application.stage?.name ?? "Sem etapa"}
                    {application.job ? ` · vaga ${jobStatusLabels[application.job.status].toLowerCase()}` : ""} · desde{" "}
                    {dateOnly.format(new Date(application.created_at))}
                    {summary?.average != null ? ` · avaliação média ${summary.average.toLocaleString("pt-BR")} (${summary.ratings})` : ""}
                    {summary?.done ? ` · ${summary.done} entrevista(s) realizada(s)` : ""}
                  </p>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-ink-soft">Não participa de processos seletivos visíveis para você.</p>
        )}
      </Card>

      <Card className="break-inside-avoid p-5">
        <h2 className="mb-3 text-lg font-bold">Observações das unidades</h2>
        {observations.length ? (
          <ul className="divide-y divide-line">
            {observations.map((note) => (
              <li key={note.id} className="py-2">
                <p className="whitespace-pre-line [overflow-wrap:anywhere]">{note.body}</p>
                <p className="text-xs text-ink-soft">
                  {note.unit ? `Unidade ${note.unit.code} · ` : ""}
                  {names.get(note.author_id) ?? "Equipe"} · {dateOnly.format(new Date(note.created_at))}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-soft">Nenhuma observação.</p>
        )}
        <p className="mt-3 text-xs text-ink-soft">Anotações privadas não entram no relatório.</p>
      </Card>
    </div>
  );
}
