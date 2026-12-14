import "server-only";

import { cache } from "react";

import { normalizeText } from "@/lib/candidates/rules";
import { createClient } from "@/lib/supabase/server";

import { buildJobHistory, type AuditRow } from "./history";
import type { JobFilters, JobStatus } from "./rules";

/**
 * Leituras da gestão de vagas (Fase 6). Todas com a sessão do usuário, sob RLS:
 * cada unidade só recebe as próprias vagas e candidaturas.
 */

export type PositionRow = { id: string; name: string; active: boolean };

export const listPositions = cache(async (): Promise<PositionRow[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("job_positions").select("id, name, active").order("name");
  return data ?? [];
});

export type JobListItem = {
  id: string;
  title: string;
  status: JobStatus;
  positionName: string | null;
  unitCode: string;
  unitName: string;
  applications: number;
  createdAt: string;
  openedAt: string | null;
  closedAt: string | null;
};

export async function listJobs(filters: JobFilters & { unitId: string | null }) {
  const supabase = await createClient();
  let query = supabase
    .from("jobs")
    .select(
      "id, title, status, created_at, opened_at, closed_at, position:job_positions(name), unit:units!inner(code, name), applications:job_applications(count)",
    );

  if (filters.status === "ativas") query = query.in("status", ["rascunho", "aberta", "pausada"]);
  else if (filters.status) query = query.eq("status", filters.status);
  if (filters.position) query = query.eq("position_id", filters.position);
  if (filters.unitId) query = query.eq("unit_id", filters.unitId);
  if (filters.period) {
    const days = Number(filters.period);
    query = query.gte("created_at", new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString());
  }

  const { data, error } = await query.order("created_at", { ascending: false }).limit(200);
  const needle = normalizeText(filters.query);
  const items: JobListItem[] = (data ?? [])
    .map((row) => ({
      id: row.id,
      title: row.title,
      status: row.status,
      positionName: row.position?.name ?? null,
      unitCode: row.unit.code,
      unitName: row.unit.name,
      applications: row.applications[0]?.count ?? 0,
      createdAt: row.created_at,
      openedAt: row.opened_at,
      closedAt: row.closed_at,
    }))
    .filter((item) => !needle || normalizeText(`${item.title} ${item.positionName ?? ""}`).includes(needle));

  return { items, failed: Boolean(error) };
}

/** Vagas abertas por unidade (visão geral e página da unidade). */
export const countOpenJobsByUnit = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.from("jobs").select("unit_id").eq("status", "aberta");
  const counts = new Map<string, number>();
  for (const row of data ?? []) counts.set(row.unit_id, (counts.get(row.unit_id) ?? 0) + 1);
  return counts;
});

export const listUnitJobs = cache(async (unitId: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("jobs")
    .select("id, title, status, applications:job_applications(count)")
    .eq("unit_id", unitId)
    .in("status", ["aberta", "pausada", "rascunho"])
    .order("created_at", { ascending: false })
    .limit(6);
  return (data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    status: row.status,
    applications: row.applications[0]?.count ?? 0,
  }));
});

/* ---------------------------------------------------------------------------
 * Detalhe da vaga
 * ------------------------------------------------------------------------- */

export const getJob = cache(async (id: string) => {
  const supabase = await createClient();
  const { data: job } = await supabase
    .from("jobs")
    .select(
      "id, unit_id, title, description, required_requirements, desired_requirements, competencies, education_level, experience, status, close_reason, close_note, created_by, created_at, opened_at, closed_at, duplicated_from, position_id, position:job_positions(id, name, active), unit:units(code, name)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!job) return null;

  const { data: applications, error } = await supabase
    .from("job_applications")
    .select(
      "id, created_at, created_by, stage_id, candidate:candidates(id, full_name, desired_position, region_status, region:regions(name)), stage:recruitment_stages(name, outcome, position)",
    )
    .eq("job_id", id)
    .order("created_at", { ascending: false });

  const personIds = [job.created_by, ...(applications ?? []).map((row) => row.created_by)].filter(
    (value): value is string => Boolean(value),
  );
  const { data: people } = personIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", [...new Set(personIds)])
    : { data: [] as { id: string; full_name: string }[] };

  return {
    job,
    applications: applications ?? [],
    names: new Map((people ?? []).map((person) => [person.id, person.full_name])),
    failed: Boolean(error),
  };
});

/**
 * Candidatos liberados para a unidade da vaga que ainda não estão nela.
 * Para o RH o RLS já limita à própria unidade; o filtro por unidade vale
 * também para o admin geral (a candidatura exige disponibilidade na unidade).
 */
export async function searchCandidatesForJob(params: { jobId: string; unitId: string; query: string }) {
  const supabase = await createClient();
  const needle = normalizeText(params.query);

  let query = supabase
    .from("candidates")
    .select("id, full_name, desired_position, region:regions(name), candidate_units!inner(unit_id, status)")
    .eq("candidate_units.unit_id", params.unitId)
    .eq("candidate_units.status", "ativo");
  if (needle) query = query.ilike("search_text", `%${needle}%`);

  const [{ data: found }, { data: already }] = await Promise.all([
    query.order("created_at", { ascending: false }).limit(30),
    supabase.from("job_applications").select("candidate_id").eq("job_id", params.jobId),
  ]);
  const taken = new Set((already ?? []).map((row) => row.candidate_id));
  return (found ?? [])
    .filter((row) => !taken.has(row.id))
    .slice(0, 10)
    .map((row) => ({
      id: row.id,
      fullName: row.full_name ?? "Sem nome",
      desiredPosition: row.desired_position,
      regionName: row.region?.name ?? null,
    }));
}

/** Processos seletivos do candidato visíveis ao usuário (ficha do candidato). */
export const listCandidateApplications = cache(async (candidateId: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("job_applications")
    .select("id, created_at, job:jobs(id, title, status), unit:units(code, name), stage:recruitment_stages(name)")
    .eq("candidate_id", candidateId)
    .order("created_at", { ascending: false });
  return data ?? [];
});

/**
 * Histórico da vaga (quem criou, editou, publicou, pausou, encerrou, adicionou ou
 * retirou candidatos), lido do registro de auditoria. O RLS só deixa o admin geral
 * ler `audit_logs`; para os outros perfis, a página nem chama esta função.
 */
export async function getJobHistory(jobId: string) {
  const supabase = await createClient();
  const columns = "id, occurred_at, actor_id, actor_role, action, table_name, changed_fields, old_data, new_data";
  const [jobRows, applicationRows] = await Promise.all([
    supabase.from("audit_logs").select(columns).eq("table_name", "jobs").eq("record_id", jobId).limit(200),
    supabase
      .from("audit_logs")
      .select(columns)
      .eq("table_name", "job_applications")
      .or(`new_data->>job_id.eq.${jobId},old_data->>job_id.eq.${jobId}`)
      .limit(500),
  ]);
  if (jobRows.error || applicationRows.error) return { events: [], failed: true };

  const rows = [...(jobRows.data ?? []), ...(applicationRows.data ?? [])] as AuditRow[];
  const pick = (key: string) =>
    [...new Set(rows.flatMap((row) => [row.new_data?.[key], row.old_data?.[key]]).filter((v): v is string => typeof v === "string"))];
  const actorIds = [...new Set(rows.map((row) => row.actor_id).filter((v): v is string => Boolean(v)))];
  const candidateIds = pick("candidate_id");
  const stageIds = pick("stage_id");

  const [people, candidates, stages] = await Promise.all([
    actorIds.length ? supabase.from("profiles").select("id, full_name").in("id", actorIds) : Promise.resolve({ data: [] }),
    candidateIds.length ? supabase.from("candidates").select("id, full_name").in("id", candidateIds) : Promise.resolve({ data: [] }),
    stageIds.length ? supabase.from("recruitment_stages").select("id, name").in("id", stageIds) : Promise.resolve({ data: [] }),
  ]);

  return {
    failed: false,
    events: buildJobHistory(rows, {
      people: new Map((people.data ?? []).map((p) => [p.id, p.full_name ?? "Sem nome"])),
      candidates: new Map((candidates.data ?? []).map((c) => [c.id, c.full_name ?? "Candidato"])),
      stages: new Map((stages.data ?? []).map((s) => [s.id, s.name])),
    }),
  };
}
