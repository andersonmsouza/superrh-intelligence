import Link from "next/link";
import type { ReactNode } from "react";

import { AutoRefresh } from "@/components/ai/auto-refresh";
import { JobStatus } from "@/components/ai/job-status";
import { RequestAnalysis } from "@/components/ai/request-analysis";
import { Badge, Card, SectionHeading } from "@/components/ui";
import type { getCandidateAi } from "@/lib/ai/queries";
import {
  confidenceLabels,
  confidenceTone,
  degreeStatusLabels,
  educationText,
  formatMonths,
  isActiveJob,
  modelLabel,
  readingLabels,
  type Confidence,
  type Extraction,
} from "@/lib/ai/rules";

const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

function ConfidenceBadge({ value, show }: { value: Confidence; show: boolean }) {
  return show ? <Badge tone={confidenceTone[value]}>{confidenceLabels[value]}</Badge> : null;
}

function Row({ label, children, confidence, show }: { label: string; children: ReactNode; confidence?: Confidence; show: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-sm font-semibold text-ink-soft">{label}</dt>
      <dd className="flex flex-wrap items-center gap-2 [overflow-wrap:anywhere]">
        <span>{children}</span>
        {confidence ? <ConfidenceBadge value={confidence} show={show} /> : null}
      </dd>
    </div>
  );
}

function period(start: string | null, end: string | null, current: boolean) {
  const format = (value: string | null) => (value ? value.split("-").reverse().join("/") : "?");
  return `${format(start)} a ${current ? "atual" : format(end)}`;
}

/** Leitura do currículo pela IA e perfil aprovado (7.9 a 7.12, D-48). */
export function AiSection({
  candidateId,
  currentResumeId,
  ai,
  isGeneral,
}: {
  candidateId: string;
  currentResumeId: string | null;
  ai: Awaited<ReturnType<typeof getCandidateAi>>;
  isGeneral: boolean;
}) {
  const { job, extraction, approved } = ai;
  const data: Extraction | null = approved?.data ?? extraction?.dados ?? null;
  const suggestions = !approved?.data; // ainda são sugestões da IA: mostra a confiança
  const active = isActiveJob(job?.status);

  return (
    <section aria-labelledby="leitura-ia">
      <AutoRefresh active={active} />
      <SectionHeading
        id="leitura-ia"
        aside={approved?.data ? <Badge tone="positive">Revisado pelo admin geral</Badge> : data ? <Badge tone="highlight">Sugestões da IA</Badge> : null}
      >
        Perfil profissional
      </SectionHeading>
      <Card className="flex flex-col gap-5 p-5">
        {!currentResumeId ? (
          <p className="text-sm text-ink-soft">Envie um currículo: a IA lê o arquivo e sugere o perfil profissional.</p>
        ) : null}

        <JobStatus job={job} stale={job?.stale} />
        {ai.failed ? <p className="text-sm text-offer">Parte da leitura não carregou. Recarregue a página.</p> : null}

        {approved?.data ? (
          <p className="text-sm text-ink-soft">
            Aprovado por {approved.reviewerName ?? "admin geral"} em {dateTime.format(new Date(approved.reviewedAt))}.
            {extraction && approved.sourceAnalysisId !== extraction.id ? " Há uma leitura mais nova da IA para revisar." : ""}
          </p>
        ) : data ? (
          <p className="text-sm text-ink-soft">
            Dados sugeridos pela IA, ainda não revisados. A IA apoia; a decisão é sempre de uma pessoa.
          </p>
        ) : null}

        {data ? (
          <>
            <dl className="grid gap-4 sm:grid-cols-2">
              <Row label="Cargo pretendido" confidence={data.cargo_pretendido.confianca} show={suggestions}>
                {data.cargo_pretendido.valor ?? "Não identificado"}
              </Row>
              <Row label="Disponibilidade" confidence={data.disponibilidade.confianca} show={suggestions}>
                {data.disponibilidade.valor ?? "Não identificada"}
              </Row>
              <Row label="Escolaridade" confidence={data.escolaridade.confianca} show={suggestions}>
                {educationText(data.escolaridade)}
              </Row>
              <Row label="Tempo de experiência (calculado)" show={false}>
                {formatMonths(extraction?.months ?? null)}
              </Row>
            </dl>

            <div>
              <h3 className="text-sm font-semibold text-ink-soft">Experiências</h3>
              {data.experiencias.length ? (
                <ul className="mt-2 flex flex-col gap-3">
                  {data.experiencias.map((exp, index) => (
                    <li key={index} className="rounded-md border border-line p-3">
                      <p className="flex flex-wrap items-center gap-2 font-semibold">
                        {[exp.cargo, exp.empresa].filter(Boolean).join(" · ") || "Experiência"}
                        <ConfidenceBadge value={exp.confianca} show={suggestions} />
                      </p>
                      <p className="text-sm text-ink-soft">{period(exp.inicio, exp.fim, exp.atual)}</p>
                      {exp.atividades.length ? (
                        <ul className="mt-1 list-disc pl-5 text-sm">
                          {exp.atividades.map((activity) => (
                            <li key={activity}>{activity}</li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-sm">Nenhuma identificada.</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <h3 className="text-sm font-semibold text-ink-soft">Cursos</h3>
                {data.cursos.length ? (
                  <ul className="mt-1 flex flex-col gap-1 text-sm">
                    {data.cursos.map((course, index) => (
                      <li key={index} className="flex flex-wrap items-center gap-2">
                        {[course.nome, course.carga_horaria_horas ? `${course.carga_horaria_horas}h` : null, course.ano].filter(Boolean).join(" · ")}
                        <ConfidenceBadge value={course.confianca} show={suggestions} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-sm">Nenhum identificado.</p>
                )}
              </div>
              <div>
                <h3 className="text-sm font-semibold text-ink-soft">Formação</h3>
                {data.formacoes.length ? (
                  <ul className="mt-1 flex flex-col gap-1 text-sm">
                    {data.formacoes.map((degree, index) => (
                      <li key={index}>
                        {[degree.curso, degree.instituicao, degreeStatusLabels[degree.situacao]].filter(Boolean).join(" · ")}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-sm">Nenhuma identificada.</p>
                )}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-ink-soft">Competências e certificações</h3>
              {data.competencias.length || data.certificacoes.length ? (
                <ul className="mt-2 flex flex-wrap gap-2" aria-label="Competências e certificações">
                  {[...data.competencias, ...data.certificacoes].map((item) => (
                    <li key={item.valor} className="rounded-full border border-line px-3 py-1 text-sm">
                      {item.valor}
                      {suggestions && item.confianca === "inferido" ? <span className="text-ink-soft"> (inferida)</span> : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-sm">Nenhuma identificada.</p>
              )}
            </div>

            {data.informacoes_ausentes.length ? (
              <div>
                <h3 className="text-sm font-semibold text-ink-soft">Informações ausentes no currículo</h3>
                <ul className="mt-1 list-disc pl-5 text-sm">
                  {data.informacoes_ausentes.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {data.resumo ? <p className="rounded-md bg-sunken p-3 text-sm">{data.resumo}</p> : null}

            {extraction ? (
              <p className="text-xs text-ink-soft">
                Leitura: {readingLabels[extraction.reading ?? ""] ?? "arquivo"} · {modelLabel(extraction.model)} ·{" "}
                {extraction.promptVersion} · {dateTime.format(new Date(extraction.createdAt))}
              </p>
            ) : null}
          </>
        ) : currentResumeId && !active && job?.status !== "erro" ? (
          <p className="text-sm text-ink-soft">O currículo vigente ainda não foi lido pela IA.</p>
        ) : null}

        {currentResumeId ? (
          <div className="flex flex-wrap items-start gap-3 border-t border-line pt-4">
            {isGeneral && extraction ? (
              <Link
                href={`/painel/candidatos/${candidateId}/perfil`}
                className="inline-flex rounded-md bg-tag px-4 py-2.5 text-sm font-bold text-tag-ink hover:brightness-95"
              >
                {approved?.data ? "Revisar perfil de novo" : "Revisar e aprovar"}
              </Link>
            ) : null}
            {!active ? (
              <RequestAnalysis type="extracao" target={currentResumeId} label={extraction ? "Ler o currículo de novo" : "Ler o currículo com a IA"} />
            ) : null}
          </div>
        ) : null}
      </Card>
    </section>
  );
}
