import { Card, EmptyState, SectionHeading, Stat } from "@/components/ui";
import {
  formatDays,
  formatPercent,
  interviewStatusLabels,
  originLabels,
  outcomeLabels,
  withConversion,
  type InterviewStatus,
  type Metrics,
} from "@/lib/recruitment/rules";

const th = "py-2 pr-4 text-left text-sm font-semibold text-ink-soft";
const td = "py-2 pr-4 tabular-nums";

/**
 * Indicadores de recrutamento (D-57): só números do sistema, sem metas e sem
 * comparação entre pessoas. Números de destaque e tabelas (funcionam na impressão
 * e com leitor de tela). Sem nomes de candidatos.
 */
export function MetricsView({ metrics, showOrigin }: { metrics: Metrics; showOrigin: boolean }) {
  const { vagas, entrevistas } = metrics;
  const funnel = withConversion(metrics.funil);
  const inProgress = funnel.filter((stage) => stage.resultado === "em_andamento");
  const results = funnel.filter((stage) => stage.resultado !== "em_andamento");
  const origin = Object.entries(metrics.origem).filter(([, total]) => (total ?? 0) > 0);

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="ind-vagas" className="flex flex-col gap-4 break-inside-avoid">
        <SectionHeading id="ind-vagas">Vagas</SectionHeading>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Abertas" value={vagas.aberta} hint={vagas.pausada ? `${vagas.pausada} pausada(s)` : "Nenhuma pausada"} />
          <Stat
            label="Encerradas"
            value={vagas.encerrada}
            hint={`${vagas.preenchida} preenchida(s) · ${vagas.cancelada} cancelada(s) · ${vagas.outro} por outro motivo`}
          />
          <Stat label="Tempo médio para preencher" value={formatDays(vagas.dias_para_preencher)} hint="Da abertura ao encerramento como preenchida" />
          <Stat label="Candidaturas" value={metrics.candidaturas} hint={vagas.rascunho ? `${vagas.rascunho} vaga(s) em rascunho` : undefined} />
        </dl>
      </section>

      <section aria-labelledby="ind-funil" className="flex flex-col gap-4 break-inside-avoid">
        <SectionHeading id="ind-funil" aside="“Passaram” conta quem esteve na etapa em algum momento">
          Funil
        </SectionHeading>
        <Card className="overflow-x-auto p-5">
          {funnel.length && metrics.candidaturas ? (
            <table className="w-full min-w-[36rem]">
              <caption className="sr-only">Funil de recrutamento por etapa</caption>
              <thead className="border-b border-line">
                <tr>
                  <th scope="col" className={th}>Etapa</th>
                  <th scope="col" className={th}>Agora</th>
                  <th scope="col" className={th}>Passaram</th>
                  <th scope="col" className={th}>Conversão</th>
                  <th scope="col" className={th}>Tempo médio na etapa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[...inProgress, ...results].map((stage) => (
                  <tr key={stage.id}>
                    <th scope="row" className="py-2 pr-4 text-left font-semibold">
                      {stage.nome}
                      {stage.unidade ? <span className="font-normal text-ink-soft"> · unidade {stage.unidade}</span> : null}
                      {stage.resultado !== "em_andamento" ? (
                        <span className="font-normal text-ink-soft"> · {outcomeLabels[stage.resultado].toLowerCase()}</span>
                      ) : null}
                    </th>
                    <td className={td}>{stage.atuais}</td>
                    <td className={td}>{stage.alcancaram}</td>
                    <td className={td}>{formatPercent(stage.conversao)}</td>
                    <td className={td}>{stage.resultado === "em_andamento" ? formatDays(stage.dias_na_etapa) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <EmptyState title="Nenhuma candidatura no período." />
          )}
          <p className="mt-3 text-xs text-ink-soft">
            Conversão nas etapas em andamento: parte de quem chegou à etapa anterior. Nos resultados: parte do total de candidaturas.
            “Agora” conta só vagas não encerradas.
          </p>
          {metrics.em_vaga_encerrada.candidaturas ? (
            <p className="mt-2 text-sm">
              {metrics.em_vaga_encerrada.candidaturas === 1
                ? "1 candidatura ficou em andamento numa vaga já encerrada"
                : `${metrics.em_vaga_encerrada.candidaturas} candidaturas ficaram em andamento em vagas já encerradas`}{" "}
              (fora do “agora”).
            </p>
          ) : null}
        </Card>
      </section>

      <div className="grid items-start gap-8 lg:grid-cols-2">
        <section aria-labelledby="ind-motivos" className="flex flex-col gap-4 break-inside-avoid">
          <SectionHeading id="ind-motivos">Motivos de reprovação e desistência</SectionHeading>
          <Card className="p-5">
            {metrics.motivos.length ? (
              <table className="w-full">
                <caption className="sr-only">Motivos mais frequentes</caption>
                <thead className="border-b border-line">
                  <tr>
                    <th scope="col" className={th}>Motivo</th>
                    <th scope="col" className={th}>Resultado</th>
                    <th scope="col" className={th}>Vezes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {metrics.motivos.map((row) => (
                    <tr key={`${row.resultado}-${row.motivo}`}>
                      <td className="py-2 pr-4 [overflow-wrap:anywhere]">{row.motivo}</td>
                      <td className="py-2 pr-4">{outcomeLabels[row.resultado]}</td>
                      <td className={td}>{row.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-sm text-ink-soft">Nenhuma reprovação ou desistência no período.</p>
            )}
          </Card>
        </section>

        <section aria-labelledby="ind-entrevistas" className="flex flex-col gap-4 break-inside-avoid">
          <SectionHeading id="ind-entrevistas">Entrevistas</SectionHeading>
          <dl className="grid grid-cols-2 gap-4">
            {(Object.keys(interviewStatusLabels) as InterviewStatus[]).map((status) => (
              <Stat key={status} label={interviewStatusLabels[status]} value={entrevistas[status]} />
            ))}
          </dl>
          {metrics.em_vaga_encerrada.entrevistas_marcadas ? (
            <p className="text-sm text-ink-soft">
              Fora da conta de marcadas:{" "}
              {metrics.em_vaga_encerrada.entrevistas_marcadas === 1
                ? "1 entrevista que ficou marcada numa vaga encerrada."
                : `${metrics.em_vaga_encerrada.entrevistas_marcadas} entrevistas que ficaram marcadas em vagas encerradas.`}
            </p>
          ) : null}
        </section>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-2">
        <section aria-labelledby="ind-regioes" className="flex flex-col gap-4 break-inside-avoid">
          <SectionHeading id="ind-regioes" aside="Situação atual, sem filtro de período">
            Candidatos disponíveis por região
          </SectionHeading>
          <Card className="p-5">
            {metrics.regioes.length ? (
              <table className="w-full">
                <caption className="sr-only">Candidatos disponíveis por região</caption>
                <thead className="border-b border-line">
                  <tr>
                    <th scope="col" className={th}>Região</th>
                    <th scope="col" className={th}>Candidatos</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {metrics.regioes.map((row) => (
                    <tr key={row.regiao}>
                      <td className="py-2 pr-4">{row.regiao}</td>
                      <td className={td}>{row.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-sm text-ink-soft">Nenhum candidato disponível.</p>
            )}
          </Card>
        </section>

        {showOrigin ? (
          <section aria-labelledby="ind-origem" className="flex flex-col gap-4 break-inside-avoid">
            <SectionHeading id="ind-origem">Origem dos currículos</SectionHeading>
            <dl className="grid grid-cols-2 gap-4">
              {origin.length ? (
                origin.map(([channel, total]) => (
                  <Stat key={channel} label={originLabels[channel as keyof typeof originLabels] ?? channel} value={total ?? 0} />
                ))
              ) : (
                <p className="text-sm text-ink-soft">Nenhum currículo recebido no período.</p>
              )}
            </dl>
          </section>
        ) : null}
      </div>
    </div>
  );
}
