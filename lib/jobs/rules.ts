/**
 * Regras puras da gestão de vagas (Fase 6): rótulos, validação do formulário,
 * situações permitidas e filtros da lista. Sem acesso a dados.
 *
 * O banco repete as regras essenciais (trigger validate_job, RLS): estas
 * existem para dar retorno claro na interface.
 */

import { cleanText, isUuid } from "@/lib/candidates/rules";
import type { Database } from "@/lib/supabase/database.types";

export type JobStatus = Database["public"]["Enums"]["job_status"];
export type EducationLevel = Database["public"]["Enums"]["education_level"];
export type CloseReason = Database["public"]["Enums"]["job_close_reason"];

export const jobStatusLabels: Record<JobStatus, string> = {
  rascunho: "Rascunho",
  aberta: "Aberta",
  pausada: "Pausada",
  encerrada: "Encerrada",
};

/** Tom da etiqueta de situação (a cor nunca é a única informação: o texto diz a situação). */
export const jobStatusTone: Record<JobStatus, "neutral" | "positive" | "negative" | "highlight"> = {
  rascunho: "neutral",
  aberta: "positive",
  pausada: "highlight",
  encerrada: "neutral",
};

export const educationLabels: Record<EducationLevel, string> = {
  fundamental_incompleto: "Fundamental incompleto",
  fundamental_completo: "Fundamental completo",
  medio_incompleto: "Médio incompleto",
  medio_completo: "Médio completo",
  tecnico: "Técnico",
  superior_incompleto: "Superior incompleto",
  superior_completo: "Superior completo",
};

export const closeReasonLabels: Record<CloseReason, string> = {
  preenchida: "Vaga preenchida",
  cancelada: "Vaga cancelada",
  outro: "Outro motivo",
};

export function isEducationLevel(value: unknown): value is EducationLevel {
  return typeof value === "string" && value in educationLabels;
}

export function isCloseReason(value: unknown): value is CloseReason {
  return typeof value === "string" && value in closeReasonLabels;
}

/* ---------------------------------------------------------------------------
 * Situação (mesmas regras do trigger private.validate_job, D-46)
 * ------------------------------------------------------------------------- */

const transitions: Record<JobStatus, JobStatus[]> = {
  rascunho: ["aberta", "encerrada"],
  aberta: ["pausada", "encerrada"],
  pausada: ["aberta", "encerrada"],
  encerrada: [],
};

export function canChangeStatus(from: JobStatus, to: JobStatus): boolean {
  return transitions[from].includes(to);
}

export function isEditable(status: JobStatus): boolean {
  return status !== "encerrada";
}

/* ---------------------------------------------------------------------------
 * Formulário
 * ------------------------------------------------------------------------- */

export const MAX_LIST_ITEMS = 30;
export const MAX_ITEM_LENGTH = 200;

/** Uma linha por item: sem vazios, sem repetidos (ignorando maiúsculas). */
export function parseLines(value: unknown): string[] {
  const seen = new Set<string>();
  const items: string[] = [];
  for (const line of String(value ?? "").split(/\r?\n/)) {
    const item = line.replace(/^\s*[-•*]\s*/, "").replace(/\s+/g, " ").trim();
    if (!item || seen.has(item.toLowerCase())) continue;
    seen.add(item.toLowerCase());
    items.push(item);
  }
  return items;
}

export type JobInput = {
  positionId: string;
  title: string;
  description: string;
  required: string[];
  desired: string[];
  competencies: string[];
  educationLevel: EducationLevel | "";
  experience: string;
};

export function readJobForm(formData: FormData): JobInput {
  const education = formData.get("educationLevel");
  return {
    positionId: String(formData.get("positionId") ?? ""),
    title: cleanText(formData.get("title"), 160),
    description: String(formData.get("description") ?? "").trim().slice(0, 10_001),
    required: parseLines(formData.get("required")),
    desired: parseLines(formData.get("desired")),
    competencies: parseLines(formData.get("competencies")),
    educationLevel: isEducationLevel(education) ? education : "",
    experience: cleanText(formData.get("experience"), 500),
  };
}

/** Valida a vaga. `publishing` = a vaga vai ficar aberta (exige cargo). */
export function validateJob(input: JobInput, publishing: boolean): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  if (input.title.length < 3 || input.title.length > 160) errors.title = ["Informe um título entre 3 e 160 caracteres."];
  if (input.positionId && !isUuid(input.positionId)) errors.positionId = ["Escolha um cargo da lista."];
  if (publishing && !input.positionId) errors.positionId = ["Escolha o cargo para abrir a vaga."];
  if (input.description.length > 10_000) errors.description = ["Use até 10.000 caracteres."];
  for (const [field, items] of [
    ["required", input.required],
    ["desired", input.desired],
    ["competencies", input.competencies],
  ] as const) {
    if (items.length > MAX_LIST_ITEMS) errors[field] = [`Use até ${MAX_LIST_ITEMS} itens.`];
    else if (items.some((item) => item.length > MAX_ITEM_LENGTH)) errors[field] = [`Cada item com até ${MAX_ITEM_LENGTH} caracteres.`];
  }
  if (input.experience.length > 500) errors.experience = ["Use até 500 caracteres."];
  return errors;
}

/** Valores para repor no formulário após um erro. */
export function jobFormValues(input: JobInput): Record<string, string> {
  return {
    positionId: input.positionId,
    title: input.title,
    description: input.description,
    required: input.required.join("\n"),
    desired: input.desired.join("\n"),
    competencies: input.competencies.join("\n"),
    educationLevel: input.educationLevel,
    experience: input.experience,
  };
}

/* ---------------------------------------------------------------------------
 * Filtros da lista (URL)
 * ------------------------------------------------------------------------- */

export type JobFilters = {
  query: string;
  status: JobStatus | "ativas" | null;
  position: string | null;
  period: "30" | "90" | "365" | null;
  unit: string | null;
};

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/** Sem filtro de situação, a lista mostra as vagas ativas (rascunho, aberta, pausada). */
export function parseJobFilters(params: Record<string, string | string[] | undefined>): JobFilters {
  const status = first(params.situacao);
  const position = first(params.cargo);
  const period = first(params.periodo);
  const unit = first(params.unidade);
  return {
    query: first(params.busca).trim().slice(0, 80),
    status:
      status === "todas"
        ? null
        : status in jobStatusLabels
          ? (status as JobStatus)
          : "ativas",
    position: isUuid(position) ? position : null,
    period: period === "30" || period === "90" || period === "365" ? period : null,
    unit: /^\d{2}$/.test(unit) ? unit : null,
  };
}

export function hasJobFilters(filters: JobFilters): boolean {
  return Boolean(filters.query || filters.status !== "ativas" || filters.position || filters.period || filters.unit);
}
