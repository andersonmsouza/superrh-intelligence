import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AutoRefresh } from "@/components/ai/auto-refresh";
import { RequestAnalysis } from "@/components/ai/request-analysis";
import { Badge, buttonClass, ButtonLink, Card, EmptyState, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { requireRole } from "@/lib/auth/dal";
import { channelLabels } from "@/lib/candidates/rules";
import { INBOUND_LIMIT, listInbound } from "@/lib/inbound/queries";
import { inboundStatus, needsAttention, senderText } from "@/lib/inbound/rules";

import { ResolveButton } from "./resolve-button";

export const metadata: Metadata = { title: "Recebimentos" };

const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

export default function InboundPage({ searchParams }: PageProps<"/painel/recebimentos">) {
  return (
    <Suspense fallback={<PageSkeleton blocks={3} />}>
      <Inbound searchParams={searchParams} />
    </Suspense>
  );
}

/** Currículos que chegaram pelos canais automáticos (Fase 8, D-54). Só o admin geral. */
async function Inbound({ searchParams }: { searchParams: PageProps<"/painel/recebimentos">["searchParams"] }) {
  await requireRole("admin_geral");
  const view = (await searchParams).ver;
  const showAll = view === "todos";
  const { items, failed } = await listInbound({ onlyAttention: !showAll });
  const active = items.some((item) => ["recebido", "armazenado", "processando"].includes(item.processing_status));

  return (
    <div className="flex flex-col gap-6">
      <AutoRefresh active={active} />
      <PageHeader
        eyebrow="E-mail da rede · canais automáticos"
        title="Recebimentos"
        description="Currículos que chegaram sozinhos. Cada um é guardado, lido pela IA e ligado ao candidato. O que não deu certo fica aqui para uma pessoa resolver."
      />
      {failed ? <Notice tone="negative">Não foi possível carregar os recebimentos. Recarregue a página.</Notice> : null}

      <nav aria-label="Filtro dos recebimentos" className="flex flex-wrap gap-2">
        {[
          { href: "/painel/recebimentos", label: "Precisam de atenção", current: !showAll },
          { href: "/painel/recebimentos?ver=todos", label: "Todos", current: showAll },
        ].map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={tab.current ? "page" : undefined}
            className={`rounded-md border px-3 py-2 text-sm font-semibold ${
              tab.current ? "border-tag bg-tag text-tag-ink" : "border-line hover:bg-line/50"
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      {items.length ? (
        <Card className="p-5">
          <ul aria-label="Recebimentos" className="divide-y divide-line">
            {items.map((item) => {
              const hasHash = Boolean(item.file_sha256);
              const state = inboundStatus({ status: item.processing_status, hasHash, hasCandidate: Boolean(item.candidate) });
              const pending = needsAttention({ status: item.processing_status, resolvedAt: item.attention_resolved_at, hasHash });
              const label = item.original_filename ?? item.message?.subject ?? "mensagem sem anexo";
              return (
                <li key={item.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                    <div className="min-w-0 [overflow-wrap:anywhere]">
                      <p className="font-semibold">{item.original_filename ?? "Mensagem sem anexo"}</p>
                      <p className="text-sm text-ink-soft">
                        {item.message?.form_data
                          ? "Formulário do site"
                          : `${item.message ? channelLabels[item.message.channel] : "Canal"} · ${senderText(item.message?.sender ?? null)}`}{" "}
                        · <time dateTime={item.received_at}>{dateTime.format(new Date(item.received_at))}</time>
                      </p>
                      {item.message?.form_data ? (
                        <p className="text-sm text-ink-soft">
                          Informado pelo candidato: {[item.message.form_data.nome, item.message.form_data.telefone, item.message.form_data.regiao]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      ) : item.message?.subject ? (
                        <p className="text-sm text-ink-soft">Assunto: {item.message.subject}</p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Badge tone={state.tone}>{state.label}</Badge>
                      {item.attention_resolved_at && !(item.processing_status === "rejeitado" && hasHash) ? <Badge>Resolvido</Badge> : null}
                    </div>
                  </div>

                  {item.latestMessage && item.processing_status !== "analisado" ? (
                    <p className={`text-sm ${pending ? "text-offer" : "text-ink-soft"}`}>{item.latestMessage}</p>
                  ) : null}

                  <div className="flex flex-wrap items-start gap-3 text-sm">
                    {item.candidate ? (
                      <ButtonLink href={`/painel/candidatos/${item.candidate.id}`} size="sm">
                        Ficha de {item.candidate.full_name ?? "candidato sem nome"}
                      </ButtonLink>
                    ) : null}
                    {item.storage_key ? (
                      <a href={`/painel/recebimentos/${item.id}/arquivo`} target="_blank" rel="noreferrer" className={buttonClass({ size: "sm" })}>
                        Abrir arquivo<span className="sr-only"> {label}</span>
                      </a>
                    ) : null}
                  </div>

                  {pending ? (
                    <div className="flex flex-wrap items-start gap-3">
                      {item.processing_status === "erro" && item.storage_key ? (
                        <RequestAnalysis type="extracao" target={item.id} label="Ler de novo com a IA" />
                      ) : null}
                      <ResolveButton resumeId={item.id} label={label} />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {items.length === INBOUND_LIMIT ? (
            <p className="mt-4 text-xs text-ink-soft">Mostrando os {INBOUND_LIMIT} mais recentes.</p>
          ) : null}
        </Card>
      ) : (
        <EmptyState title={showAll ? "Nenhum currículo recebido ainda." : "Nada precisa de atenção."}>
          {showAll
            ? "Os currículos enviados ao e-mail da rede aparecem aqui quando o n8n e o serviço de processamento estão ligados."
            : "Erros, mensagens sem anexo e arquivos não aceitos aparecem aqui para uma pessoa resolver."}
        </EmptyState>
      )}
    </div>
  );
}
