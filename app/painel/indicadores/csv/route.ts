import { getSession } from "@/lib/auth/dal";
import { getMetrics } from "@/lib/recruitment/queries";
import { metricsCsv } from "@/lib/recruitment/rules";
import { metricsScope } from "@/lib/recruitment/scope";

/**
 * CSV dos indicadores (9.14, D-58): só números, nenhum dado pessoal de candidato.
 * O recorte segue as mesmas regras da tela; o banco soma só o que o RLS deixa ver.
 */
export async function GET(request: Request) {
  const session = await getSession();
  if (session.status !== "active") return new Response("Não autorizado.", { status: 401 });

  const params = Object.fromEntries(new URL(request.url).searchParams);
  const scope = await metricsScope(session.profile, params);
  const { metrics, failed } = await getMetrics(scope.unit?.id ?? null, scope.since);
  if (failed) return new Response("Não foi possível calcular os indicadores.", { status: 500 });

  const csv = metricsCsv(metrics, { unidade: scope.label, periodo: scope.periodLabel });
  const name = `indicadores-${scope.unit ? `unidade-${scope.unit.code}` : "consolidado"}-${scope.period}.csv`;
  // BOM para o Excel abrir os acentos certos.
  return new Response(`﻿${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
