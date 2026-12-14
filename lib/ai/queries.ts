import "server-only";

import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

import { readExtraction, readExtractionResult, readMatchResult, type AiJobStatus } from "./rules";

/** Leituras da IA no painel, sempre com a sessão de quem vê (RLS). */

type JobRow = { id: string; status: AiJobStatus; error_message: string | null; created_at: string; attempts: number };

/** Pedido ativo há mais de 2 minutos: provavelmente o serviço de processamento está desligado. */
function withStale<T extends { status: AiJobStatus; created_at: string } | null>(job: T): (T & { stale: boolean }) | null {
  if (!job) return null;
  const active = job.status === "pendente" || job.status === "processando";
  return { ...job, stale: active && Date.now() - new Date(job.created_at).getTime() > 2 * 60 * 1000 };
}

/** Análise do currículo vigente e perfil aprovado (ficha do candidato). */
export const getCandidateAi = cache(async (candidateId: string, currentResumeId: string | null) => {
  const supabase = await createClient();
  const [job, extraction, approved] = await Promise.all([
    currentResumeId
      ? supabase
          .from("ai_jobs")
          .select("id, status, error_message, created_at, attempts")
          .eq("resume_id", currentResumeId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    currentResumeId
      ? supabase
          .from("ai_analyses")
          .select("id, model, prompt_version, created_at, result")
          .eq("resume_id", currentResumeId)
          .eq("analysis_type", "extracao")
          .eq("status", "sucesso")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase
      .from("candidate_profiles")
      .select("data, source_analysis_id, reviewed_by, reviewed_at")
      .eq("candidate_id", candidateId)
      .maybeSingle(),
  ]);

  let reviewerName: string | null = null;
  if (approved.data?.reviewed_by) {
    const { data } = await supabase.from("profiles").select("full_name").eq("id", approved.data.reviewed_by).maybeSingle();
    reviewerName = data?.full_name ?? null;
  }

  const result = extraction.data ? readExtractionResult(extraction.data.result) : null;
  return {
    job: withStale((job.data as JobRow | null) ?? null),
    extraction:
      extraction.data && result
        ? { id: extraction.data.id, model: extraction.data.model, promptVersion: extraction.data.prompt_version, createdAt: extraction.data.created_at, ...result }
        : null,
    approved: approved.data
      ? {
          data: readExtraction(approved.data.data),
          sourceAnalysisId: approved.data.source_analysis_id,
          reviewedAt: approved.data.reviewed_at,
          reviewerName,
        }
      : null,
    failed: Boolean(job.error || extraction.error || approved.error),
  };
});

export type ApplicationScore = {
  score: number | null;
  ceiling: boolean;
  analysisId: string | null;
  job: { status: AiJobStatus; error: string | null; stale: boolean } | null;
};

/** Score mais recente e situação da fila de cada candidatura de uma vaga. */
export async function getApplicationScores(applicationIds: string[]): Promise<Map<string, ApplicationScore>> {
  const scores = new Map<string, ApplicationScore>();
  if (!applicationIds.length) return scores;
  const supabase = await createClient();
  const [analyses, jobs] = await Promise.all([
    supabase
      .from("ai_analyses")
      .select("id, application_id, score, result, created_at")
      .in("application_id", applicationIds)
      .eq("analysis_type", "compatibilidade")
      .eq("status", "sucesso")
      .order("created_at", { ascending: false }),
    supabase
      .from("ai_jobs")
      .select("application_id, status, error_message, created_at")
      .in("application_id", applicationIds)
      .order("created_at", { ascending: false }),
  ]);
  for (const id of applicationIds) {
    const latest = analyses.data?.find((row) => row.application_id === id);
    const job = jobs.data?.find((row) => row.application_id === id);
    scores.set(id, {
      score: latest?.score ?? null,
      ceiling: latest ? readMatchResult(latest.result)?.teto_aplicado === true : false,
      analysisId: latest?.id ?? null,
      job: job ? { status: job.status, error: job.error_message, stale: withStale(job)!.stale } : null,
    });
  }
  return scores;
}

/** Detalhe da comparação de uma candidatura e o histórico de análises dela (7.15, 7.16). */
export const getApplicationAnalysis = cache(async (applicationId: string) => {
  const supabase = await createClient();
  const { data: application } = await supabase
    .from("job_applications")
    .select("id, job_id, candidate_id, unit_id, stage_id, created_at, created_by, candidate:candidates(id, full_name), stage:recruitment_stages(name, outcome)")
    .eq("id", applicationId)
    .maybeSingle();
  if (!application) return null;

  const [analyses, job] = await Promise.all([
    supabase
      .from("ai_analyses")
      .select("id, status, model, prompt_version, criteria_version, weights, score, result, error_message, created_at")
      .eq("application_id", applicationId)
      .eq("analysis_type", "compatibilidade")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("ai_jobs")
      .select("id, status, error_message, created_at, attempts")
      .eq("application_id", applicationId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const history = (analyses.data ?? []).map((row) => ({
    id: row.id,
    status: row.status,
    model: row.model,
    promptVersion: row.prompt_version,
    criteriaVersion: row.criteria_version,
    score: row.score,
    error: row.error_message,
    createdAt: row.created_at,
    result: row.status === "sucesso" ? readMatchResult(row.result) : null,
  }));

  return {
    application,
    history,
    current: history.find((row) => row.status === "sucesso" && row.result) ?? null,
    job: withStale((job.data as JobRow | null) ?? null),
    failed: Boolean(analyses.error || job.error),
  };
});
