import "server-only";

import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

import { readMetrics, type InterviewStatus, type StageOutcome } from "./rules";

/**
 * Leituras do recrutamento (Fase 9), sempre com a sessão do usuário, sob RLS:
 * cada unidade só recebe as próprias candidaturas, entrevistas e indicadores.
 */

export type StageOption = { id: string; name: string; outcome: StageOutcome; position: number; unitId: string | null };

/** Etapas ativas disponíveis para uma unidade: padrão + extras da unidade, na ordem do funil. */
export const listStagesForUnit = cache(async (unitId: string): Promise<StageOption[]> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("recruitment_stages")
    .select("id, name, outcome, position, unit_id")
    .eq("active", true)
    .or(`unit_id.is.null,unit_id.eq.${unitId}`)
    .order("position")
    .order("name");
  return (data ?? []).map((row) => ({ id: row.id, name: row.name, outcome: row.outcome, position: row.position, unitId: row.unit_id }));
});

/** Nomes da equipe da unidade (função unit_team, só para quem acessa a unidade). */
export const getUnitTeam = cache(async (unitId: string) => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("unit_team", { p_unit: unitId });
  return (data ?? []) as { id: string; full_name: string; active: boolean }[];
});

export type StageEvent = {
  id: string;
  at: string;
  from: string | null;
  to: string | null;
  toOutcome: StageOutcome | null;
  reason: string | null;
  actorId: string | null;
};

export type InterviewRow = {
  id: string;
  status: InterviewStatus;
  scheduledAt: string | null;
  conductedAt: string | null;
  interviewerId: string | null;
  summary: string | null;
  createdAt: string;
  createdBy: string | null;
};

export type EvaluationRow = { id: string; rating: number; body: string; authorId: string; createdAt: string };

/** Processo de uma candidatura: etapas, entrevistas e avaliações (9.5 a 9.8). */
export const getApplicationProcess = cache(async (applicationId: string) => {
  const supabase = await createClient();
  const [history, interviews, evaluations] = await Promise.all([
    supabase
      .from("application_stage_history")
      .select("id, changed_at, reason, changed_by, from:recruitment_stages!application_stage_history_from_stage_id_fkey(name), to:recruitment_stages!application_stage_history_to_stage_id_fkey(name, outcome)")
      .eq("application_id", applicationId)
      .order("changed_at", { ascending: true }),
    supabase
      .from("interviews")
      .select("id, status, scheduled_at, conducted_at, interviewer_id, summary, created_at, created_by")
      .eq("application_id", applicationId)
      .order("created_at", { ascending: false }),
    supabase
      .from("candidate_notes")
      .select("id, rating, body, author_id, created_at")
      .eq("application_id", applicationId)
      .eq("kind", "avaliacao")
      .order("created_at", { ascending: false }),
  ]);

  return {
    failed: Boolean(history.error || interviews.error || evaluations.error),
    stages: (history.data ?? []).map(
      (row): StageEvent => ({
        id: row.id,
        at: row.changed_at,
        from: row.from?.name ?? null,
        to: row.to?.name ?? null,
        toOutcome: row.to?.outcome ?? null,
        reason: row.reason,
        actorId: row.changed_by,
      }),
    ),
    interviews: (interviews.data ?? []).map(
      (row): InterviewRow => ({
        id: row.id,
        status: row.status,
        scheduledAt: row.scheduled_at,
        conductedAt: row.conducted_at,
        interviewerId: row.interviewer_id,
        summary: row.summary,
        createdAt: row.created_at,
        createdBy: row.created_by,
      }),
    ),
    evaluations: (evaluations.data ?? []).map(
      (row): EvaluationRow => ({ id: row.id, rating: row.rating ?? 0, body: row.body, authorId: row.author_id, createdAt: row.created_at }),
    ),
  };
});

/** Indicadores (D-57), calculados no banco sob RLS. */
export async function getMetrics(unitId: string | null, since: string | null) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("recruitment_metrics", {
    ...(unitId ? { p_unit: unitId } : {}),
    ...(since ? { p_since: since } : {}),
  });
  return { metrics: readMetrics(data), failed: Boolean(error) };
}

export type StageAdminRow = {
  id: string;
  name: string;
  position: number;
  outcome: StageOutcome;
  active: boolean;
  unit: { id: string; code: string; name: string } | null;
  inUse: number;
};

/** Etapas para a tela de configuração: padrão e extras visíveis (RLS), com quantas candidaturas estão em cada uma agora. */
export async function listStagesForAdmin(): Promise<{ rows: StageAdminRow[]; failed: boolean }> {
  const supabase = await createClient();
  const [{ data, error }, { data: usage }] = await Promise.all([
    supabase
      .from("recruitment_stages")
      .select("id, name, position, outcome, active, unit:units(id, code, name)")
      .order("position")
      .order("name"),
    supabase.from("job_applications").select("stage_id"),
  ]);
  const counts = new Map<string, number>();
  for (const row of usage ?? []) if (row.stage_id) counts.set(row.stage_id, (counts.get(row.stage_id) ?? 0) + 1);
  return {
    failed: Boolean(error),
    rows: (data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      position: row.position,
      outcome: row.outcome,
      active: row.active,
      unit: row.unit,
      inUse: counts.get(row.id) ?? 0,
    })),
  };
}

export type ProcessSummary = { ratings: number; average: number | null; interviews: number; done: number };

/** Resumo por candidatura para relatórios: média das avaliações e entrevistas realizadas. */
export async function getProcessSummaries(applicationIds: string[]): Promise<Map<string, ProcessSummary>> {
  const result = new Map<string, ProcessSummary>();
  if (!applicationIds.length) return result;
  const supabase = await createClient();
  const [notes, interviews] = await Promise.all([
    supabase.from("candidate_notes").select("application_id, rating").eq("kind", "avaliacao").in("application_id", applicationIds),
    supabase.from("interviews").select("application_id, status").in("application_id", applicationIds),
  ]);
  const get = (id: string) => result.get(id) ?? { ratings: 0, average: null, interviews: 0, done: 0 };
  const sums = new Map<string, number>();
  for (const row of notes.data ?? []) {
    if (!row.application_id || row.rating == null) continue;
    const item = get(row.application_id);
    sums.set(row.application_id, (sums.get(row.application_id) ?? 0) + row.rating);
    result.set(row.application_id, { ...item, ratings: item.ratings + 1 });
  }
  for (const [id, sum] of sums) {
    const item = get(id);
    result.set(id, { ...item, average: Math.round((sum / item.ratings) * 10) / 10 });
  }
  for (const row of interviews.data ?? []) {
    const item = get(row.application_id);
    result.set(row.application_id, { ...item, interviews: item.interviews + 1, done: item.done + (row.status === "realizada" ? 1 : 0) });
  }
  return result;
}
