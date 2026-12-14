import Link from "next/link";

import { SectionHeading, Stat } from "@/components/ui";
import { getMetrics } from "@/lib/recruitment/queries";
import { formatDays, periodStart } from "@/lib/recruitment/rules";

function since90() {
  return periodStart("90");
}

/** Resumo dos indicadores (últimos 90 dias) para a visão geral e a página da unidade (D-57). */
export async function MetricsSummary({ unitId, href, title }: { unitId: string | null; href: string; title: string }) {
  const { metrics, failed } = await getMetrics(unitId, since90());
  const progress = metrics.funil.filter((stage) => stage.resultado === "em_andamento").reduce((sum, stage) => sum + stage.atuais, 0);
  return (
    <section aria-labelledby="indicadores" className="flex flex-col gap-4">
      <SectionHeading
        id="indicadores"
        aside={
          <Link href={href} className="font-semibold text-ink underline underline-offset-4">
            Ver todos os indicadores
          </Link>
        }
      >
        {title}
      </SectionHeading>
      {failed ? (
        <p className="text-sm text-offer">Não foi possível calcular os indicadores. Recarregue a página.</p>
      ) : (
        <>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Candidaturas" value={metrics.candidaturas} hint={`${progress} em andamento`} />
            <Stat label="Entrevistas realizadas" value={metrics.entrevistas.realizada} hint={`${metrics.entrevistas.marcada} marcada(s)`} />
            <Stat label="Vagas preenchidas" value={metrics.vagas.preenchida} hint={`${metrics.vagas.aberta} aberta(s) agora`} />
            <Stat label="Tempo médio para preencher" value={formatDays(metrics.vagas.dias_para_preencher)} />
          </dl>
          <p className="text-xs text-ink-soft">Últimos 90 dias: vagas criadas no período e o que pertence a elas.</p>
        </>
      )}
    </section>
  );
}
