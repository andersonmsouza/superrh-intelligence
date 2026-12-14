import type { Database } from "@/lib/supabase/database.types";

/**
 * Regras do recrutamento (Fase 9): funil, entrevistas, avaliações e indicadores.
 * O banco confere tudo de novo (D-55 a D-58); aqui ficam rótulos, leitura de
 * formulários e cálculos de apresentação.
 */

export type StageOutcome = Database["public"]["Enums"]["stage_outcome"];
export type InterviewStatus = Database["public"]["Enums"]["interview_status"];

export const outcomeLabels: Record<StageOutcome, string> = {
  em_andamento: "Em andamento",
  aprovado: "Aprovado",
  reprovado: "Reprovado",
  desistente: "Desistente",
};

export const outcomeTone: Record<StageOutcome, "neutral" | "positive" | "negative" | "highlight"> = {
  em_andamento: "neutral",
  aprovado: "positive",
  reprovado: "negative",
  desistente: "negative",
};

/** Reprovar ou registrar desistência exige motivo (D-55). */
export function needsReason(outcome: StageOutcome | null | undefined): boolean {
  return outcome === "reprovado" || outcome === "desistente";
}

export const MAX_REASON = 500;

/** Texto com parágrafos: mantém as quebras de linha, tira espaços sobrando. */
export function cleanMultiline(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max + 1);
}
export const MAX_SUMMARY = 10000;
export const MAX_EVALUATION = 2000;

export const interviewStatusLabels: Record<InterviewStatus, string> = {
  marcada: "Marcada",
  realizada: "Realizada",
  cancelada: "Cancelada",
  faltou: "Candidato faltou",
};

export const interviewStatusTone: Record<InterviewStatus, "neutral" | "positive" | "negative" | "highlight"> = {
  marcada: "highlight",
  realizada: "positive",
  cancelada: "neutral",
  faltou: "negative",
};

export function isInterviewStatus(value: unknown): value is InterviewStatus {
  return typeof value === "string" && value in interviewStatusLabels;
}

export function isOutcome(value: unknown): value is StageOutcome {
  return typeof value === "string" && value in outcomeLabels;
}

export const ratingLabels: Record<number, string> = {
  1: "1 · Não atende",
  2: "2 · Atende pouco",
  3: "3 · Atende",
  4: "4 · Atende bem",
  5: "5 · Excelente",
};

export function parseRating(value: unknown): number | null {
  const rating = Number(value);
  return Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : null;
}

/**
 * Converte "AAAA-MM-DDTHH:MM" (campo datetime-local, horário de Brasília) em ISO.
 * Brasília não tem horário de verão desde 2019: deslocamento fixo de -03:00.
 */
export function parseLocalDateTime(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00-03:00`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** ISO para o valor de um campo datetime-local em horário de Brasília. */
export function toLocalDateTimeValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(new Date(iso).getTime() - 3 * 60 * 60 * 1000);
  return date.toISOString().slice(0, 16);
}

/* ---------------------------------------------------------------------------
 * Indicadores (D-57)
 * ------------------------------------------------------------------------- */

export type FunnelStage = {
  id: string;
  nome: string;
  posicao: number;
  resultado: StageOutcome;
  unidade: string | null;
  ativa: boolean;
  atuais: number;
  alcancaram: number;
  dias_na_etapa: number | null;
};

export type Metrics = {
  vagas: {
    rascunho: number;
    aberta: number;
    pausada: number;
    encerrada: number;
    preenchida: number;
    cancelada: number;
    outro: number;
    dias_para_preencher: number | null;
  };
  candidaturas: number;
  /** D-64: o que ficou parado em vagas encerradas, fora do funil "agora". */
  em_vaga_encerrada: { candidaturas: number; entrevistas_marcadas: number };
  funil: FunnelStage[];
  motivos: { resultado: StageOutcome; motivo: string; total: number }[];
  entrevistas: Record<InterviewStatus, number>;
  origem: Partial<Record<"upload" | "email" | "whatsapp", number>>;
  regioes: { regiao: string; total: number }[];
};

export const emptyMetrics: Metrics = {
  vagas: { rascunho: 0, aberta: 0, pausada: 0, encerrada: 0, preenchida: 0, cancelada: 0, outro: 0, dias_para_preencher: null },
  candidaturas: 0,
  em_vaga_encerrada: { candidaturas: 0, entrevistas_marcadas: 0 },
  funil: [],
  motivos: [],
  entrevistas: { marcada: 0, realizada: 0, cancelada: 0, faltou: 0 },
  origem: {},
  regioes: [],
};

export const originLabels: Record<"upload" | "email" | "whatsapp", string> = {
  upload: "Cadastro manual",
  email: "E-mail",
  whatsapp: "WhatsApp",
};

export const periods = [
  { value: "30", label: "Últimos 30 dias", days: 30 },
  { value: "90", label: "Últimos 90 dias", days: 90 },
  { value: "365", label: "Últimos 12 meses", days: 365 },
  { value: "tudo", label: "Todo o período", days: null },
] as const;

export type PeriodValue = (typeof periods)[number]["value"];

export function parsePeriod(value: unknown): PeriodValue {
  return periods.some((period) => period.value === value) ? (value as PeriodValue) : "90";
}

/** Início do período (fora de componentes: usa a hora atual). */
export function periodStart(value: PeriodValue, now: number = Date.now()): string | null {
  const days = periods.find((period) => period.value === value)?.days ?? null;
  return days == null ? null : new Date(now - days * 24 * 60 * 60 * 1000).toISOString();
}

/**
 * Conversão entre etapas em andamento, na ordem do funil: quantos dos que
 * chegaram a uma etapa chegaram também à seguinte. Etapas de resultado
 * (aprovado, reprovado, desistente) mostram a parte do total que terminou nelas.
 */
export function withConversion(funnel: FunnelStage[]): (FunnelStage & { conversao: number | null })[] {
  const total = funnel.find((stage) => stage.resultado === "em_andamento")?.alcancaram ?? 0;
  let previous: number | null = null;
  return funnel.map((stage) => {
    let conversao: number | null;
    if (stage.resultado === "em_andamento") {
      conversao = previous == null ? null : previous > 0 ? stage.alcancaram / previous : null;
      previous = stage.alcancaram;
    } else {
      conversao = total > 0 ? stage.alcancaram / total : null;
    }
    return { ...stage, conversao };
  });
}

export function formatPercent(value: number | null): string {
  return value == null ? "—" : `${Math.round(value * 100)}%`;
}

export function formatDays(value: number | null): string {
  if (value == null) return "—";
  const text = value.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  return value === 1 ? "1 dia" : `${text} dias`;
}

/** Lê o JSON do banco com valores padrão (nunca quebra a página por um campo ausente). */
export function readMetrics(value: unknown): Metrics {
  if (!value || typeof value !== "object") return emptyMetrics;
  const raw = value as Partial<Metrics>;
  return {
    vagas: { ...emptyMetrics.vagas, ...(raw.vagas ?? {}) },
    candidaturas: Number(raw.candidaturas ?? 0),
    em_vaga_encerrada: { ...emptyMetrics.em_vaga_encerrada, ...(raw.em_vaga_encerrada ?? {}) },
    funil: Array.isArray(raw.funil) ? raw.funil : [],
    motivos: Array.isArray(raw.motivos) ? raw.motivos : [],
    entrevistas: { ...emptyMetrics.entrevistas, ...(raw.entrevistas ?? {}) },
    origem: raw.origem && typeof raw.origem === "object" ? raw.origem : {},
    regioes: Array.isArray(raw.regioes) ? raw.regioes : [],
  };
}

/** CSV só com números (D-58): nenhum dado pessoal de candidato. */
export function metricsCsv(metrics: Metrics, context: { unidade: string; periodo: string }): string {
  const rows: (string | number)[][] = [["seção", "indicador", "valor"]];
  rows.push(["contexto", "unidade", context.unidade], ["contexto", "período", context.periodo]);
  const v = metrics.vagas;
  rows.push(
    ["vagas", "rascunho", v.rascunho],
    ["vagas", "abertas", v.aberta],
    ["vagas", "pausadas", v.pausada],
    ["vagas", "encerradas", v.encerrada],
    ["vagas", "encerradas: preenchidas", v.preenchida],
    ["vagas", "encerradas: canceladas", v.cancelada],
    ["vagas", "encerradas: outro motivo", v.outro],
    ["vagas", "dias médios para preencher", v.dias_para_preencher ?? ""],
    ["candidaturas", "total", metrics.candidaturas],
    ["vagas encerradas", "candidaturas que ficaram em andamento", metrics.em_vaga_encerrada.candidaturas],
    ["vagas encerradas", "entrevistas que ficaram marcadas", metrics.em_vaga_encerrada.entrevistas_marcadas],
  );
  for (const stage of withConversion(metrics.funil)) {
    const name = stage.unidade ? `${stage.nome} (unidade ${stage.unidade})` : stage.nome;
    rows.push(
      ["funil", `${name}: agora (vagas não encerradas)`, stage.atuais],
      ["funil", `${name}: passaram`, stage.alcancaram],
      ["funil", `${name}: conversão`, stage.conversao == null ? "" : Math.round(stage.conversao * 100) / 100],
      ["funil", `${name}: dias médios na etapa`, stage.dias_na_etapa ?? ""],
    );
  }
  for (const [status, label] of Object.entries(interviewStatusLabels)) {
    rows.push(["entrevistas", label.toLowerCase(), metrics.entrevistas[status as InterviewStatus]]);
  }
  for (const [channel, total] of Object.entries(metrics.origem)) {
    rows.push(["origem dos currículos", originLabels[channel as keyof typeof originLabels] ?? channel, total ?? 0]);
  }
  for (const region of metrics.regioes) rows.push(["disponíveis por região", region.regiao, region.total]);
  return rows.map((row) => row.map(csvCell).join(";")).join("\r\n") + "\r\n";
}

function csvCell(value: string | number): string {
  // Planilhas em português: decimal com vírgula (o separador de colunas é ";").
  const text = typeof value === "number" ? String(value).replace(".", ",") : value;
  // Evita fórmulas ao abrir no Excel e escapa aspas.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[";\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}
