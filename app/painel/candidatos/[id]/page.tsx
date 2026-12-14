import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Badge, Card, EmptyState, Notice, PageHeader, PageSkeleton, SectionHeading } from "@/components/ui";
import { requireActiveProfile } from "@/lib/auth/dal";
import { getCandidate, listRegions } from "@/lib/candidates/queries";
import { getCandidateAi } from "@/lib/ai/queries";
import { listCandidateApplications } from "@/lib/jobs/queries";
import { jobStatusLabels } from "@/lib/jobs/rules";
import { channelLabels, formatBytes, isUuid, needsRegionReview, regionStatusLabels } from "@/lib/candidates/rules";
import { listUnits } from "@/lib/panel/queries";

import { AiSection } from "./ai-section";
import { AvailabilityControls } from "./availability-controls";
import { CandidateEditForm } from "./candidate-edit-form";
import { ClearDuplicateButton } from "./clear-duplicate-button";
import { NoteForm } from "./note-form";
import { ResumeUpload } from "./resume-upload";

export const metadata: Metadata = { title: "Ficha do candidato" };

export default function CandidatePage({ params, searchParams }: PageProps<"/painel/candidatos/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton blocks={4} />}>
      <CandidateSheet params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const dateTime = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

const statusLabels: Record<string, string> = {
  recebido: "Recebido",
  armazenado: "Armazenado",
  processando: "Em processamento",
  processado: "Processado",
  analisado: "Analisado",
  erro: "Erro",
  sem_documento: "Sem documento",
  rejeitado: "Rejeitado",
};

type HistoryEvent = { at: string; title: string; detail?: string };

async function CandidateSheet({
  params,
  searchParams,
}: {
  params: PageProps<"/painel/candidatos/[id]">["params"];
  searchParams: PageProps<"/painel/candidatos/[id]">["searchParams"];
}) {
  const profile = await requireActiveProfile();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!isUuid(id)) notFound();

  const sheet = await getCandidate(id);
  if (!sheet) notFound();

  const isGeneral = profile.role === "admin_geral";
  const { candidate, resumes, availability, notes, names } = sheet;
  const currentResumeId = resumes.find((resume) => resume.is_current)?.id ?? null;
  const [[regions, { units }], applications, ai] = await Promise.all([
    isGeneral ? Promise.all([listRegions(), listUnits()]) : Promise.resolve([[], { units: [] }] as const),
    listCandidateApplications(id),
    getCandidateAi(id, currentResumeId),
  ]);
  const person = (personId: string | null, fallback: string) => (personId ? (names.get(personId) ?? fallback) : fallback);

  const history: HistoryEvent[] = [
    {
      at: candidate.created_at,
      title: `Cadastro (${channelLabels[candidate.registered_channel].toLowerCase()})`,
      detail: `Por ${person(candidate.registered_by, "outra equipe")}`,
    },
    ...resumes.map((resume) => ({
      at: resume.received_at,
      title: `Currículo recebido por ${channelLabels[resume.channel].toLowerCase()}`,
      detail: [resume.original_filename, person(resume.uploaded_by, "outra equipe")].filter(Boolean).join(" · "),
    })),
    ...availability.flatMap((row) => {
      const unit = row.unit ? `${row.unit.code} · ${row.unit.name}` : "unidade";
      const events: HistoryEvent[] = [
        {
          at: row.made_available_at,
          title: `Liberado para ${unit}`,
          detail: row.source === "regiao" ? "Pela região de moradia" : `Manual, por ${person(row.made_available_by, "outra equipe")}`,
        },
      ];
      if (row.revoked_at) {
        events.push({ at: row.revoked_at, title: `Acesso revogado para ${unit}`, detail: `Por ${person(row.revoked_by, "admin geral")}` });
      }
      return events;
    }),
  ].sort((a, b) => b.at.localeCompare(a.at));

  const activeUnits = availability.filter((row) => row.status === "ativo");
  const unitNotes = notes.filter((note) => note.kind !== "anotacao_privada");
  const privateNotes = notes.filter((note) => note.kind === "anotacao_privada");

  return (
    <div className="flex flex-col gap-8">
      <p className="text-sm">
        <Link href="/painel/candidatos" className="font-semibold underline underline-offset-4">
          ← Candidatos
        </Link>
      </p>

      {query.perfil === "aprovado" ? <Notice>Perfil profissional aprovado. As próximas comparações com vagas usam este perfil.</Notice> : null}
      {query.cadastro === "novo" ? (
        <Notice>Candidato cadastrado. Agora envie o currículo, se tiver.</Notice>
      ) : null}
      {sheet.failed ? <Notice tone="negative">Parte da ficha não carregou. Recarregue a página.</Notice> : null}

      <PageHeader
        eyebrow={candidate.desired_position ?? "Cargo pretendido não informado"}
        title={candidate.full_name ?? "Sem nome"}
        actions={
          <Link
            href={`/painel/candidatos/${candidate.id}/relatorio`}
            className="inline-flex rounded-md border border-line bg-surface px-4 py-2.5 text-sm font-bold hover:bg-line/40"
          >
            Relatório para imprimir
          </Link>
        }
      />

      <div className="flex flex-wrap gap-2">
        <Badge tone={needsRegionReview(candidate.region_status) ? "highlight" : "neutral"}>
          {candidate.region?.name ?? regionStatusLabels[candidate.region_status]}
        </Badge>
        {candidate.region ? <Badge>{regionStatusLabels[candidate.region_status]}</Badge> : null}
        <Badge>{channelLabels[candidate.registered_channel]}</Badge>
        {isGeneral && candidate.duplicate_suspect ? <Badge tone="negative">Possível duplicata</Badge> : null}
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-8">
          <section aria-labelledby="dados">
            <SectionHeading id="dados">Dados</SectionHeading>
            <Card className="p-5">
              <dl className="grid gap-4 sm:grid-cols-2">
                <Info label="E-mail" value={candidate.email} />
                <Info label="Telefone" value={candidate.phone} />
                <Info label="Região informada" value={candidate.region_declared} />
                <Info label="Região considerada" value={candidate.region?.name ?? regionStatusLabels[candidate.region_status]} />
              </dl>
              {isGeneral ? (
                <details className="mt-5 rounded-md border border-line px-3 py-2">
                  <summary className="cursor-pointer text-sm font-semibold">Corrigir dados</summary>
                  <div className="mt-3">
                    <CandidateEditForm
                      candidate={{
                        id: candidate.id,
                        fullName: candidate.full_name ?? "",
                        email: candidate.email ?? "",
                        phone: candidate.phone ?? "",
                        regionDeclared: candidate.region_declared ?? "",
                        desiredPosition: candidate.desired_position ?? "",
                        regionId: candidate.region_id ?? "",
                      }}
                      regions={regions.map((region) => ({ value: region.id, label: region.active ? region.name : `${region.name} (inativa)` }))}
                    />
                  </div>
                </details>
              ) : (
                <p className="mt-4 text-sm text-ink-soft">Correções no cadastro são feitas pelo admin geral.</p>
              )}
              {isGeneral && candidate.duplicate_suspect ? (
                <div className="mt-4 flex flex-col gap-2 rounded-md border border-offer/40 bg-offer/10 p-3 text-sm">
                  <p>
                    Outro cadastro usa o mesmo telefone. Confira em{" "}
                    <Link
                      href={`/painel/candidatos?busca=${encodeURIComponent((candidate.phone ?? "").replace(/\D/g, "").slice(-8))}`}
                      className="font-semibold underline underline-offset-4"
                    >
                      candidatos com este telefone
                    </Link>
                    . Nada é juntado automaticamente.
                  </p>
                  <ClearDuplicateButton candidateId={candidate.id} />
                </div>
              ) : null}
            </Card>
          </section>

          <section aria-labelledby="curriculos">
            <SectionHeading id="curriculos" aside="PDF, DOCX, JPG ou PNG, até 10 MB">
              Currículos
            </SectionHeading>
            <Card className="flex flex-col gap-5 p-5">
              {resumes.length ? (
                <ul className="divide-y divide-line">
                  {resumes.map((resume) => (
                    <li key={resume.id} className="flex flex-col gap-2 py-3 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{resume.original_filename ?? "Arquivo sem nome"}</p>
                        <p className="text-sm text-ink-soft">
                          {dateTime.format(new Date(resume.received_at))} · {channelLabels[resume.channel]}
                          {resume.file_size_bytes ? ` · ${formatBytes(resume.file_size_bytes)}` : ""}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {resume.is_current ? <Badge tone="positive">Vigente</Badge> : <Badge>Histórico</Badge>}
                        <Badge>{statusLabels[resume.processing_status] ?? resume.processing_status}</Badge>
                        <a
                          href={`/painel/candidatos/${candidate.id}/curriculos/${resume.id}`}
                          target="_blank"
                          rel="noopener"
                          className="text-sm font-semibold underline underline-offset-4"
                        >
                          Abrir<span className="sr-only"> {resume.original_filename}</span>
                        </a>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ink-soft">Nenhum currículo recebido ainda.</p>
              )}
              <ResumeUpload candidateId={candidate.id} hasCurrent={resumes.some((resume) => resume.is_current)} />
            </Card>
          </section>

          <AiSection candidateId={candidate.id} currentResumeId={currentResumeId} ai={ai} isGeneral={isGeneral} />

          <section aria-labelledby="processos">
            <SectionHeading id="processos" aside={isGeneral ? "De todas as unidades" : "Da sua unidade"}>
              Processos seletivos
            </SectionHeading>
            {applications.length ? (
              <Card>
                <ul className="divide-y divide-line">
                  {applications.map((application) => (
                    <li key={application.id} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        {application.job ? (
                          <Link href={`/painel/vagas/${application.job.id}`} className="font-semibold underline-offset-4 hover:underline">
                            {application.job.title}
                          </Link>
                        ) : (
                          <span className="font-semibold">Vaga</span>
                        )}
                        <p className="text-sm text-ink-soft">
                          {[
                            application.unit ? `${application.unit.code} · ${application.unit.name}` : null,
                            application.job ? `vaga ${jobStatusLabels[application.job.status].toLowerCase()}` : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      <Badge>{application.stage?.name ?? "Sem etapa"}</Badge>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : (
              <EmptyState title="Não está em nenhuma vaga.">Para incluir, abra uma vaga aberta da unidade e adicione o candidato.</EmptyState>
            )}
          </section>

          <section aria-labelledby="observacoes">
            <SectionHeading
              id="observacoes"
              aside={isGeneral ? "De todas as unidades" : "Visíveis só para a sua unidade"}
            >
              Observações internas
            </SectionHeading>
            <Card className="flex flex-col gap-5 p-5">
              {profile.unit ? <NoteForm candidateId={candidate.id} /> : null}
              {unitNotes.length || privateNotes.length ? (
                <ul className="flex flex-col gap-3">
                  {[...unitNotes, ...privateNotes]
                    .sort((a, b) => b.created_at.localeCompare(a.created_at))
                    .map((note) => (
                      <li key={note.id} className="rounded-md border border-line bg-paper p-3">
                        <p className="text-sm whitespace-pre-line">{note.body}</p>
                        <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-soft">
                          {note.kind === "anotacao_privada" ? <Badge>Privada</Badge> : null}
                          {isGeneral && note.unit ? <Badge>{`${note.unit.code} · ${note.unit.name}`}</Badge> : null}
                          <span>
                            {person(note.author_id, "Equipe da unidade")} · {dateTime.format(new Date(note.created_at))}
                          </span>
                        </p>
                      </li>
                    ))}
                </ul>
              ) : (
                <EmptyState title="Nenhuma observação.">
                  {profile.unit
                    ? "Observações ficam visíveis à equipe da sua unidade. Anotações privadas, só a você e ao admin geral."
                    : "As unidades registram aqui o que observaram sobre o candidato."}
                </EmptyState>
              )}
            </Card>
          </section>
        </div>

        <aside className="flex flex-col gap-8">
          <section aria-labelledby="unidades">
            <SectionHeading id="unidades">Unidades com acesso</SectionHeading>
            <Card className="p-4">
              {isGeneral ? (
                <AvailabilityControls
                  candidateId={candidate.id}
                  rows={availability.map((row) => ({
                    unitId: row.unit_id,
                    label: row.unit ? `${row.unit.code} · ${row.unit.name}` : "Unidade",
                    active: row.status === "ativo",
                    source: row.source,
                  }))}
                  units={units.filter((unit) => unit.active).map((unit) => ({ value: unit.id, label: `${unit.code} · ${unit.name}` }))}
                />
              ) : (
                <ul className="flex flex-col gap-2 text-sm">
                  {activeUnits.map((row) => (
                    <li key={row.unit_id} className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{row.unit ? `${row.unit.code} · ${row.unit.name}` : "Sua unidade"}</span>
                      <Badge>{row.source === "regiao" ? "Pela região" : "Manual"}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </section>

          <section aria-labelledby="historico">
            <SectionHeading id="historico">Histórico de recebimento</SectionHeading>
            <ol className="flex flex-col gap-4 border-l-2 border-line pl-4">
              {history.map((event, index) => (
                <li key={`${event.at}-${index}`} className="relative">
                  <span aria-hidden="true" className="absolute top-1.5 -left-[1.4rem] size-2.5 rounded-full bg-rail" />
                  <p className="text-sm font-semibold">{event.title}</p>
                  {event.detail ? <p className="text-sm text-ink-soft">{event.detail}</p> : null}
                  <p className="text-xs text-ink-soft">{dateTime.format(new Date(event.at))}</p>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-sm text-ink-soft">{label}</dt>
      <dd className="font-medium [overflow-wrap:anywhere]">{value || "Não informado"}</dd>
    </div>
  );
}
