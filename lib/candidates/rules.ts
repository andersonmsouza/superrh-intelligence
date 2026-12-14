/**
 * Regras puras do banco de talentos (Fase 5): validação do cadastro, filtros da
 * lista e verificação dos arquivos de currículo. Sem acesso a dados.
 *
 * O banco repete as validações essenciais (register_candidate, register_resume,
 * bucket privado). Estas regras existem para dar retorno claro na interface.
 */

import type { Database } from "@/lib/supabase/database.types";

export type RegionStatus = Database["public"]["Enums"]["region_status"];
export type DocumentChannel = Database["public"]["Enums"]["document_channel"];

export const regionStatusLabels: Record<RegionStatus, string> = {
  identificada: "Região identificada",
  revisada: "Região revisada",
  ambigua: "Região a revisar",
  nao_identificada: "Região não informada",
};

export const channelLabels: Record<DocumentChannel, string> = {
  upload: "Cadastro manual",
  whatsapp: "WhatsApp",
  email: "E-mail",
};

/** Região que precisa de uma pessoa decidir (PROJECT_CONTEXT §7). */
export function needsRegionReview(status: RegionStatus): boolean {
  return status === "ambigua" || status === "nao_identificada";
}

/* ---------------------------------------------------------------------------
 * Cadastro
 * ------------------------------------------------------------------------- */

export type CandidateInput = {
  fullName: string;
  email: string;
  phone: string;
  regionDeclared: string;
  desiredPosition: string;
};

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function cleanText(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max + 1);
}

export function phoneDigits(value: string): string {
  return value.replace(/\D/g, "");
}

/** Valida o cadastro. Devolve erros por campo (vazio = válido). */
export function validateCandidate(input: CandidateInput): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  if (input.fullName.length < 3 || input.fullName.length > 200) errors.fullName = ["Informe o nome completo."];
  if (!input.email && !input.phone) {
    errors.email = ["Informe e-mail ou telefone."];
  }
  if (input.email && (input.email.length > 320 || !EMAIL_PATTERN.test(input.email))) {
    errors.email = ["E-mail inválido."];
  }
  if (input.phone && (input.phone.length > 40 || phoneDigits(input.phone).length < 8)) {
    errors.phone = ["Telefone inválido. Use DDD e número."];
  }
  if (input.regionDeclared.length > 200) errors.regionDeclared = ["Use até 200 caracteres."];
  if (input.desiredPosition.length > 120) errors.desiredPosition = ["Use até 120 caracteres."];
  return errors;
}

/* ---------------------------------------------------------------------------
 * Pesquisa e filtros (URL)
 * ------------------------------------------------------------------------- */

/** Mesma normalização de private.normalize_text no banco. */
export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export type PeriodFilter = "7" | "30" | "90";

export type CandidateFilters = {
  query: string;
  /** id da região */
  region: string | null;
  /** só candidatos com região a revisar */
  regionReview: boolean;
  channel: DocumentChannel | null;
  period: PeriodFilter | null;
  /** código da unidade (só admin geral) */
  unit: string | null;
  /** só possíveis duplicatas (só admin geral) */
  duplicates: boolean;
  page: number;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export function parseCandidateFilters(params: Record<string, string | string[] | undefined>): CandidateFilters {
  const region = first(params.regiao);
  const channel = first(params.origem);
  const period = first(params.periodo);
  const unit = first(params.unidade);
  const page = Number.parseInt(first(params.pagina), 10);
  return {
    query: first(params.busca).trim().slice(0, 80),
    region: isUuid(region) ? region : null,
    regionReview: first(params.revisao) === "regiao",
    channel: channel === "upload" || channel === "whatsapp" || channel === "email" ? channel : null,
    period: period === "7" || period === "30" || period === "90" ? period : null,
    unit: /^\d{2}$/.test(unit) ? unit : null,
    duplicates: first(params.duplicatas) === "sim",
    page: Number.isFinite(page) && page > 1 && page < 10_000 ? page : 1,
  };
}

export function hasActiveFilters(filters: CandidateFilters): boolean {
  return Boolean(
    filters.query ||
      filters.region ||
      filters.regionReview ||
      filters.channel ||
      filters.period ||
      filters.unit ||
      filters.duplicates,
  );
}

/** Monta a URL da lista mantendo os filtros e trocando a página. */
export function candidatesHref(filters: CandidateFilters, page: number): string {
  const params = new URLSearchParams();
  if (filters.query) params.set("busca", filters.query);
  if (filters.region) params.set("regiao", filters.region);
  if (filters.regionReview) params.set("revisao", "regiao");
  if (filters.channel) params.set("origem", filters.channel);
  if (filters.period) params.set("periodo", filters.period);
  if (filters.unit) params.set("unidade", filters.unit);
  if (filters.duplicates) params.set("duplicatas", "sim");
  if (page > 1) params.set("pagina", String(page));
  const query = params.toString();
  return query ? `/painel/candidatos?${query}` : "/painel/candidatos";
}

/* ---------------------------------------------------------------------------
 * Arquivos de currículo (D-07, D-39)
 * ------------------------------------------------------------------------- */

export const MAX_RESUME_BYTES = 10 * 1024 * 1024;

export const resumeTypes = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
} as const;

export type ResumeMime = (typeof resumeTypes)[keyof typeof resumeTypes];

export const RESUME_ACCEPT = ".pdf,.docx,.jpg,.jpeg,.png";

/** Tipo do arquivo pela extensão; null se não for aceito. */
export function resumeMimeFromName(filename: string): ResumeMime | null {
  const extension = filename.toLowerCase().split(".").pop() ?? "";
  return extension in resumeTypes ? resumeTypes[extension as keyof typeof resumeTypes] : null;
}

export function resumeExtension(mime: ResumeMime): string {
  return mime === "application/pdf" ? "pdf" : mime === "image/png" ? "png" : mime === "image/jpeg" ? "jpg" : "docx";
}

/** Confere a assinatura do arquivo (os primeiros bytes), não só a extensão. */
export function matchesSignature(bytes: Uint8Array, mime: ResumeMime): boolean {
  const starts = (...signature: number[]) => signature.every((byte, index) => bytes[index] === byte);
  switch (mime) {
    case "application/pdf":
      return starts(0x25, 0x50, 0x44, 0x46); // %PDF
    case "image/png":
      return starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    case "image/jpeg":
      return starts(0xff, 0xd8, 0xff);
    default:
      return starts(0x50, 0x4b, 0x03, 0x04); // DOCX é um ZIP
  }
}

/** Primeira checagem, no navegador, antes de enviar. */
export function checkResumeFile(file: { name: string; size: number }): string | null {
  if (!resumeMimeFromName(file.name)) return "Formato não aceito. Envie PDF, DOCX, JPG ou PNG.";
  if (file.size <= 0) return "O arquivo está vazio.";
  if (file.size > MAX_RESUME_BYTES) return "O arquivo passa de 10 MB.";
  return null;
}

export function formatBytes(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}
