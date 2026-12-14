import "server-only";

import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

import type { CandidateFilters, DocumentChannel, RegionStatus } from "./rules";

/**
 * Leituras do banco de talentos (Fase 5). Todas com a sessão do usuário, sob RLS:
 * o RH só recebe candidatos disponibilizados para a própria unidade, e só as
 * observações da própria unidade. Nada aqui usa a chave secreta.
 */

export const PAGE_SIZE = 25;

export type CandidateListItem = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  desiredPosition: string | null;
  regionDeclared: string | null;
  regionName: string | null;
  regionStatus: RegionStatus;
  channel: DocumentChannel;
  duplicateSuspect: boolean;
  createdAt: string;
};

const LIST_COLUMNS =
  "id, full_name, email, phone, desired_position, region_declared, region_status, registered_channel, duplicate_suspect, created_at, region:regions(name)";

type ListRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  desired_position: string | null;
  region_declared: string | null;
  region_status: RegionStatus;
  registered_channel: DocumentChannel;
  duplicate_suspect: boolean;
  created_at: string;
  region: { name: string } | null;
};

export async function listCandidates(
  filters: CandidateFilters & { normalizedQuery: string; unitId: string | null },
): Promise<{ items: CandidateListItem[]; total: number; failed: boolean }> {
  const supabase = await createClient();
  const columns = filters.unitId ? `${LIST_COLUMNS}, candidate_units!inner(unit_id, status)` : LIST_COLUMNS;

  let query = supabase.from("candidates").select(columns, { count: "exact" });
  if (filters.unitId) {
    query = query.eq("candidate_units.unit_id", filters.unitId).eq("candidate_units.status", "ativo");
  }
  if (filters.normalizedQuery) query = query.ilike("search_text", `%${filters.normalizedQuery}%`);
  if (filters.region) query = query.eq("region_id", filters.region);
  if (filters.regionReview) query = query.in("region_status", ["ambigua", "nao_identificada"]);
  if (filters.channel) query = query.eq("registered_channel", filters.channel);
  if (filters.period) {
    const days = Number(filters.period);
    query = query.gte("created_at", new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString());
  }
  if (filters.duplicates) query = query.eq("duplicate_suspect", true);

  const from = (filters.page - 1) * PAGE_SIZE;
  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + PAGE_SIZE - 1);

  const rows = (data ?? []) as unknown as ListRow[];
  return {
    items: rows.map((row) => ({
      id: row.id,
      fullName: row.full_name ?? "Sem nome",
      email: row.email,
      phone: row.phone,
      desiredPosition: row.desired_position,
      regionDeclared: row.region_declared,
      regionName: row.region?.name ?? null,
      regionStatus: row.region_status,
      channel: row.registered_channel,
      duplicateSuspect: row.duplicate_suspect,
      createdAt: row.created_at,
    })),
    total: count ?? 0,
    failed: Boolean(error),
  };
}

export type RegionOption = { id: string; name: string; active: boolean };

/** Regiões cadastradas (qualquer usuário ativo lê). */
export const listRegions = cache(async (): Promise<RegionOption[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("regions").select("id, name, active").order("name");
  return data ?? [];
});

/** Quantos candidatos o usuário vê; para admin geral, também quantos precisam de revisão. */
export const countCandidates = cache(async () => {
  const supabase = await createClient();
  const [all, review, duplicates] = await Promise.all([
    supabase.from("candidates").select("id", { count: "exact", head: true }),
    supabase
      .from("candidates")
      .select("id", { count: "exact", head: true })
      .in("region_status", ["ambigua", "nao_identificada"]),
    supabase.from("candidates").select("id", { count: "exact", head: true }).eq("duplicate_suspect", true),
  ]);
  return {
    total: all.count ?? 0,
    regionReview: review.count ?? 0,
    duplicates: duplicates.count ?? 0,
    failed: Boolean(all.error),
  };
});

/** Candidatos disponíveis (ativos) para uma unidade. */
export const countAvailableForUnit = cache(async (unitId: string) => {
  const supabase = await createClient();
  const { count } = await supabase
    .from("candidate_units")
    .select("candidate_id", { count: "exact", head: true })
    .eq("unit_id", unitId)
    .eq("status", "ativo");
  return count ?? 0;
});

/* ---------------------------------------------------------------------------
 * Ficha do candidato
 * ------------------------------------------------------------------------- */

export type CandidateDetail = Awaited<ReturnType<typeof getCandidate>>;

/** Ficha completa. null quando não existe ou o RLS não deixa ver (mesma resposta). */
export const getCandidate = cache(async (id: string) => {
  const supabase = await createClient();
  const { data: candidate } = await supabase
    .from("candidates")
    .select(
      "id, full_name, email, phone, desired_position, region_declared, region_id, region_status, registered_channel, registered_by, registered_unit_id, duplicate_suspect, created_at, updated_at, region:regions(id, name)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!candidate) return null;

  const [resumes, availability, notes] = await Promise.all([
    supabase
      .from("resumes")
      .select(
        "id, original_filename, mime_type, file_size_bytes, channel, received_at, processing_status, is_current, uploaded_by, superseded_by",
      )
      .eq("candidate_id", id)
      .order("received_at", { ascending: false }),
    supabase
      .from("candidate_units")
      .select("unit_id, source, status, made_available_at, made_available_by, revoked_at, revoked_by, unit:units(code, name)")
      .eq("candidate_id", id),
    supabase
      .from("candidate_notes")
      .select("id, unit_id, kind, body, created_at, author_id, unit:units(code, name)")
      .eq("candidate_id", id)
      .is("application_id", null)
      .order("created_at", { ascending: false }),
  ]);

  // Nomes de quem cadastrou, enviou, liberou ou escreveu: só os perfis que o RLS deixa ver.
  const personIds = new Set<string>();
  const addPerson = (value: string | null) => {
    if (value) personIds.add(value);
  };
  addPerson(candidate.registered_by);
  resumes.data?.forEach((row) => addPerson(row.uploaded_by));
  availability.data?.forEach((row) => {
    addPerson(row.made_available_by);
    addPerson(row.revoked_by);
  });
  notes.data?.forEach((row) => addPerson(row.author_id));

  const { data: people } = personIds.size
    ? await supabase.from("profiles").select("id, full_name").in("id", [...personIds])
    : { data: [] as { id: string; full_name: string }[] };
  const names = new Map((people ?? []).map((person) => [person.id, person.full_name]));

  return {
    candidate,
    resumes: resumes.data ?? [],
    availability: (availability.data ?? []).sort((a, b) => (a.unit?.code ?? "").localeCompare(b.unit?.code ?? "")),
    notes: notes.data ?? [],
    names,
    failed: Boolean(resumes.error || availability.error || notes.error),
  };
});
