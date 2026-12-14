/**
 * Regras da IA no painel (Fase 7): rótulos, leitura segura dos resultados gravados
 * pelo serviço de processamento e o formulário de revisão do perfil (D-48).
 * Funções puras, testadas no Vitest.
 */

import { cleanText } from "@/lib/candidates/rules";
import { educationLabels, isEducationLevel, type EducationLevel } from "@/lib/jobs/rules";

export type Confidence = "encontrado" | "inferido" | "nao_identificado";
export type TextField = { valor: string | null; confianca: Confidence };
export type TextItem = { valor: string; confianca: Confidence };
export type Experience = {
  empresa: string | null;
  cargo: string | null;
  inicio: string | null;
  fim: string | null;
  atual: boolean;
  atividades: string[];
  confianca: Confidence;
};
export type Course = { nome: string; instituicao: string | null; carga_horaria_horas: number | null; ano: number | null; confianca: Confidence };
export type Degree = {
  curso: string;
  instituicao: string | null;
  situacao: "concluido" | "cursando" | "trancado" | "nao_informado";
  ano_conclusao: number | null;
  confianca: Confidence;
};
export type Extraction = {
  nome: TextField;
  email: TextField;
  telefone: TextField;
  regiao_declarada: TextField;
  cargo_pretendido: TextField;
  disponibilidade: TextField;
  escolaridade: { nivel: EducationLevel | null; descricao: string | null; confianca: Confidence };
  formacoes: Degree[];
  cursos: Course[];
  certificacoes: TextItem[];
  experiencias: Experience[];
  competencias: TextItem[];
  informacoes_ausentes: string[];
  resumo: string | null;
};

export type Situation = "atendido" | "nao_atendido" | "sem_informacao";
export type Requirement = { requisito: string; situacao: Situation; evidencia: string };
export type Criterion = {
  criterio: string;
  nome: string;
  peso: number;
  nota: number | null;
  incluido: boolean;
  origem: "modelo" | "codigo";
  justificativa: string;
};
export type MatchResult = {
  score: number;
  score_sem_teto: number;
  teto_aplicado: boolean;
  requisitos_obrigatorios_nao_atendidos: string[];
  criterios: Criterion[];
  requisitos_obrigatorios: Requirement[];
  requisitos_desejaveis: Requirement[];
  pontos_fortes: string[];
  pontos_a_confirmar: string[];
  informacoes_ausentes: string[];
  justificativa: string;
  fonte: "perfil_aprovado" | "extracao" | null;
};

export type AiJobStatus = "pendente" | "processando" | "concluido" | "erro";

/* ---------------------------------------------------------------------------
 * Rótulos
 * ------------------------------------------------------------------------- */

export const confidenceLabels: Record<Confidence, string> = {
  encontrado: "Encontrado",
  inferido: "Inferido",
  nao_identificado: "Não identificado",
};

export const confidenceTone: Record<Confidence, "positive" | "highlight" | "neutral"> = {
  encontrado: "positive",
  inferido: "highlight",
  nao_identificado: "neutral",
};

export const situationLabels: Record<Situation, string> = {
  atendido: "Atendido",
  nao_atendido: "Não atendido",
  sem_informacao: "Sem informação",
};

export const situationTone: Record<Situation, "positive" | "negative" | "neutral"> = {
  atendido: "positive",
  nao_atendido: "negative",
  sem_informacao: "neutral",
};

export const jobStatusText: Record<AiJobStatus, string> = {
  pendente: "Na fila da IA",
  processando: "Em análise pela IA",
  concluido: "Análise concluída",
  erro: "A análise falhou",
};

export const readingLabels: Record<string, string> = {
  texto_pdf: "texto do PDF",
  texto_docx: "texto do DOCX",
  pdf_escaneado: "PDF escaneado, lido pela IA",
  imagem: "imagem, lida pela IA",
};

export const sourceLabels: Record<string, string> = {
  perfil_aprovado: "o perfil aprovado pelo admin geral",
  extracao: "a leitura do currículo pela IA (ainda não revisada)",
};

export const degreeStatusLabels: Record<Degree["situacao"], string> = {
  concluido: "Concluído",
  cursando: "Cursando",
  trancado: "Trancado",
  nao_informado: "Situação não informada",
};

/** Fornecedor e modelo gravados na análise ("gemini/gemini-2.5-flash") em texto legível. */
export function modelLabel(model: string): string {
  const [provider, name] = model.includes("/") ? model.split("/", 2) : ["", model];
  const providers: Record<string, string> = { gemini: "Google Gemini", claude: "Claude (Anthropic)", falso: "Teste" };
  return provider ? `${providers[provider] ?? provider} · ${name}` : model;
}

export function formatMonths(months: number | null | undefined): string {
  if (months == null) return "Não calculado";
  if (months < 1) return "Menos de 1 mês";
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts = [years ? `${years} ${years === 1 ? "ano" : "anos"}` : null, rest ? `${rest} ${rest === 1 ? "mês" : "meses"}` : null];
  return parts.filter(Boolean).join(" e ");
}

/** Faixa do score para leitura rápida; a cor nunca é a única informação (o número aparece junto). */
export function scoreTone(score: number): "positive" | "highlight" | "negative" {
  if (score >= 70) return "positive";
  if (score >= 45) return "highlight";
  return "negative";
}

export function isActiveJob(status: AiJobStatus | null | undefined): boolean {
  return status === "pendente" || status === "processando";
}

/* ---------------------------------------------------------------------------
 * Leitura segura dos resultados (jsonb vindo do banco)
 * ------------------------------------------------------------------------- */

type Json = unknown;
const isObject = (value: Json): value is Record<string, Json> => typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: Json): string | null => (typeof value === "string" && value.trim() ? value : null);
const num = (value: Json): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const strings = (value: Json): string[] => (Array.isArray(value) ? value.map(str).filter((v): v is string => v !== null) : []);
const confidence = (value: Json): Confidence =>
  value === "encontrado" || value === "inferido" || value === "nao_identificado" ? value : "nao_identificado";
const list = <T,>(value: Json, read: (item: Record<string, Json>) => T | null): T[] =>
  Array.isArray(value) ? value.filter(isObject).map(read).filter((item): item is T => item !== null) : [];

function textField(value: Json): TextField {
  if (!isObject(value)) return { valor: null, confianca: "nao_identificado" };
  const valor = str(value.valor);
  return { valor, confianca: valor ? confidence(value.confianca) : "nao_identificado" };
}

export function readExtraction(value: Json): Extraction | null {
  if (!isObject(value)) return null;
  const education = isObject(value.escolaridade) ? value.escolaridade : {};
  return {
    nome: textField(value.nome),
    email: textField(value.email),
    telefone: textField(value.telefone),
    regiao_declarada: textField(value.regiao_declarada),
    cargo_pretendido: textField(value.cargo_pretendido),
    disponibilidade: textField(value.disponibilidade),
    escolaridade: {
      nivel: isEducationLevel(education.nivel) ? education.nivel : null,
      descricao: str(education.descricao),
      confianca: confidence(education.confianca),
    },
    formacoes: list(value.formacoes, (item) => {
      const curso = str(item.curso);
      if (!curso) return null;
      const situacao = item.situacao;
      return {
        curso,
        instituicao: str(item.instituicao),
        situacao: situacao === "concluido" || situacao === "cursando" || situacao === "trancado" ? situacao : "nao_informado",
        ano_conclusao: num(item.ano_conclusao),
        confianca: confidence(item.confianca),
      };
    }),
    cursos: list(value.cursos, (item) => {
      const nome = str(item.nome);
      return nome
        ? { nome, instituicao: str(item.instituicao), carga_horaria_horas: num(item.carga_horaria_horas), ano: num(item.ano), confianca: confidence(item.confianca) }
        : null;
    }),
    certificacoes: list(value.certificacoes, (item) => (str(item.valor) ? { valor: str(item.valor)!, confianca: confidence(item.confianca) } : null)),
    experiencias: list(value.experiencias, (item) => ({
      empresa: str(item.empresa),
      cargo: str(item.cargo),
      inicio: str(item.inicio),
      fim: str(item.fim),
      atual: item.atual === true,
      atividades: strings(item.atividades),
      confianca: confidence(item.confianca),
    })),
    competencias: list(value.competencias, (item) => (str(item.valor) ? { valor: str(item.valor)!, confianca: confidence(item.confianca) } : null)),
    informacoes_ausentes: strings(value.informacoes_ausentes),
    resumo: str(value.resumo),
  };
}

export function readExtractionResult(value: Json) {
  if (!isObject(value)) return null;
  const dados = readExtraction(value.dados);
  if (!dados) return null;
  const calculado = isObject(value.calculado) ? value.calculado : {};
  const leitura = isObject(value.leitura) ? value.leitura : {};
  return { dados, months: num(calculado.tempo_experiencia_meses), reading: str(leitura.metodo) };
}

const situation = (value: Json): Situation =>
  value === "atendido" || value === "nao_atendido" || value === "sem_informacao" ? value : "sem_informacao";

export function readMatchResult(value: Json): MatchResult | null {
  if (!isObject(value) || num(value.score) === null) return null;
  const requirements = (raw: Json) =>
    list(raw, (item) => (str(item.requisito) ? { requisito: str(item.requisito)!, situacao: situation(item.situacao), evidencia: str(item.evidencia) ?? "" } : null));
  return {
    score: num(value.score)!,
    score_sem_teto: num(value.score_sem_teto) ?? num(value.score)!,
    teto_aplicado: value.teto_aplicado === true,
    requisitos_obrigatorios_nao_atendidos: strings(value.requisitos_obrigatorios_nao_atendidos),
    criterios: list(value.criterios, (item) =>
      str(item.criterio)
        ? {
            criterio: str(item.criterio)!,
            nome: str(item.nome) ?? str(item.criterio)!,
            peso: num(item.peso) ?? 0,
            nota: num(item.nota),
            incluido: item.incluido === true,
            origem: item.origem === "codigo" ? "codigo" : "modelo",
            justificativa: str(item.justificativa) ?? "",
          }
        : null,
    ),
    requisitos_obrigatorios: requirements(value.requisitos_obrigatorios),
    requisitos_desejaveis: requirements(value.requisitos_desejaveis),
    pontos_fortes: strings(value.pontos_fortes),
    pontos_a_confirmar: strings(value.pontos_a_confirmar),
    informacoes_ausentes: strings(value.informacoes_ausentes),
    justificativa: str(value.justificativa) ?? "",
    fonte: value.fonte === "perfil_aprovado" || value.fonte === "extracao" ? value.fonte : null,
  };
}

/* ---------------------------------------------------------------------------
 * Formulário de revisão do perfil (admin geral, D-48)
 * ------------------------------------------------------------------------- */

export const MAX_PROFILE_ROWS = 30;
const PERIOD = /^\d{4}(-(0[1-9]|1[0-2]))?$/;

const field = (formData: FormData, name: string, max = 200) => cleanText(formData.get(name), max);
const reviewed = (valor: string | null): TextField => ({ valor: valor || null, confianca: valor ? "encontrado" : "nao_identificado" });
const yearOrNull = (raw: string): number | null => {
  const value = Number(raw);
  return raw && Number.isInteger(value) && value >= 1950 && value <= 2100 ? value : null;
};

function lines(formData: FormData, name: string): string[] {
  const seen = new Set<string>();
  return String(formData.get(name) ?? "")
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s•\-–*]+/, "").replace(/\s+/g, " ").trim().slice(0, 200))
    .filter((line) => line && !seen.has(line.toLowerCase()) && seen.add(line.toLowerCase()))
    .slice(0, MAX_PROFILE_ROWS);
}

/** Índices das linhas enviadas (ex.: exp-0-empresa, exp-3-empresa → [0, 3]). */
function rowIndexes(formData: FormData, prefix: string): number[] {
  const indexes = new Set<number>();
  for (const key of formData.keys()) {
    const match = key.match(new RegExp(`^${prefix}-(\\d+)-`));
    if (match) indexes.add(Number(match[1]));
  }
  return [...indexes].sort((a, b) => a - b).slice(0, MAX_PROFILE_ROWS * 2);
}

export function readProfileForm(formData: FormData, base: Extraction) {
  const errors: Record<string, string[]> = {};
  const level = formData.get("escolaridade");

  const experiencias: Experience[] = [];
  for (const index of rowIndexes(formData, "exp")) {
    if (formData.get(`exp-${index}-remover`) === "on") continue;
    const empresa = field(formData, `exp-${index}-empresa`, 160);
    const cargo = field(formData, `exp-${index}-cargo`, 160);
    const inicio = field(formData, `exp-${index}-inicio`, 7);
    const fim = field(formData, `exp-${index}-fim`, 7);
    const atual = formData.get(`exp-${index}-atual`) === "on";
    if (!empresa && !cargo) continue;
    if ((inicio && !PERIOD.test(inicio)) || (fim && !PERIOD.test(fim))) {
      errors.experiencias = ["Use datas no formato AAAA-MM (ex.: 2021-03) ou só o ano."];
    }
    experiencias.push({
      empresa: empresa || null,
      cargo: cargo || null,
      inicio: inicio || null,
      fim: atual ? null : fim || null,
      atual,
      atividades: lines(formData, `exp-${index}-atividades`),
      confianca: "encontrado",
    });
  }

  const cursos: Course[] = [];
  for (const index of rowIndexes(formData, "curso")) {
    if (formData.get(`curso-${index}-remover`) === "on") continue;
    const nome = field(formData, `curso-${index}-nome`, 160);
    if (!nome) continue;
    const carga = Number(field(formData, `curso-${index}-carga`, 5));
    cursos.push({
      nome,
      instituicao: field(formData, `curso-${index}-instituicao`, 160) || null,
      carga_horaria_horas: Number.isInteger(carga) && carga > 0 && carga < 10000 ? carga : null,
      ano: yearOrNull(field(formData, `curso-${index}-ano`, 4)),
      confianca: "encontrado",
    });
  }

  if (experiencias.length > MAX_PROFILE_ROWS) errors.experiencias = [`Use até ${MAX_PROFILE_ROWS} experiências.`];
  if (cursos.length > MAX_PROFILE_ROWS) errors.cursos = [`Use até ${MAX_PROFILE_ROWS} cursos.`];

  const data: Extraction = {
    // Contatos ficam como vieram: o cadastro central é corrigido na ficha (D-40).
    nome: base.nome,
    email: base.email,
    telefone: base.telefone,
    regiao_declarada: base.regiao_declarada,
    cargo_pretendido: reviewed(field(formData, "cargo_pretendido", 120)),
    disponibilidade: reviewed(field(formData, "disponibilidade", 200)),
    escolaridade: {
      nivel: isEducationLevel(level) ? level : null,
      descricao: field(formData, "escolaridade_descricao", 200) || null,
      confianca: isEducationLevel(level) ? "encontrado" : "nao_identificado",
    },
    formacoes: base.formacoes,
    cursos: cursos.slice(0, MAX_PROFILE_ROWS),
    certificacoes: lines(formData, "certificacoes").map((valor) => ({ valor, confianca: "encontrado" as const })),
    experiencias: experiencias.slice(0, MAX_PROFILE_ROWS),
    competencias: lines(formData, "competencias").map((valor) => ({ valor, confianca: "encontrado" as const })),
    informacoes_ausentes: base.informacoes_ausentes,
    resumo: field(formData, "resumo", 600) || null,
  };
  return { data, errors };
}

export function educationText(value: Extraction["escolaridade"]): string {
  return [value.nivel ? educationLabels[value.nivel] : null, value.descricao].filter(Boolean).join(" · ") || "Não identificada";
}
