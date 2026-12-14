import { describe, expect, it } from "vitest";

import {
  formatMonths,
  modelLabel,
  readExtraction,
  readExtractionResult,
  readMatchResult,
  readProfileForm,
  scoreTone,
  type Extraction,
} from "@/lib/ai/rules";

const base: Extraction = readExtraction({
  nome: { valor: "Maria (Fictício)", confianca: "encontrado" },
  email: { valor: "maria@example.com", confianca: "encontrado" },
  telefone: { valor: null, confianca: "nao_identificado" },
  regiao_declarada: { valor: "Samambaia", confianca: "encontrado" },
  cargo_pretendido: { valor: "Caixa", confianca: "inferido" },
  disponibilidade: { valor: null, confianca: "encontrado" },
  escolaridade: { nivel: "medio_completo", descricao: null, confianca: "encontrado" },
  formacoes: [{ curso: "Técnico em Administração", instituicao: null, situacao: "x", ano_conclusao: 2020, confianca: "inferido" }],
  cursos: [],
  certificacoes: [],
  experiencias: [{ empresa: "Mercado", cargo: "Caixa", inicio: "2021-03", fim: null, atual: true, atividades: ["Atendimento"], confianca: "encontrado" }],
  competencias: [{ valor: "Comunicação", confianca: "inferido" }, { valor: "", confianca: "encontrado" }],
  informacoes_ausentes: ["Pretensão salarial"],
  resumo: "Operadora de caixa.",
})!;

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

describe("leitura dos resultados gravados pela IA", () => {
  it("corrige valores inválidos em vez de quebrar a tela", () => {
    expect(base.disponibilidade).toEqual({ valor: null, confianca: "nao_identificado" }); // sem valor não é "encontrado"
    expect(base.formacoes[0].situacao).toBe("nao_informado");
    expect(base.competencias).toEqual([{ valor: "Comunicação", confianca: "inferido" }]);
    expect(readExtraction("lixo")).toBeNull();
  });

  it("lê o resultado da extração com tempo calculado e método de leitura", () => {
    const result = readExtractionResult({ dados: base, calculado: { tempo_experiencia_meses: 70 }, leitura: { metodo: "imagem" } });
    expect(result).toMatchObject({ months: 70, reading: "imagem" });
  });

  it("lê a comparação e ignora critérios malformados", () => {
    const result = readMatchResult({
      score: 40,
      score_sem_teto: 72.5,
      teto_aplicado: true,
      requisitos_obrigatorios_nao_atendidos: ["CNH"],
      criterios: [{ criterio: "escolaridade", nome: "Escolaridade", peso: 10, nota: 100, incluido: true, origem: "codigo" }, { nota: 3 }],
      requisitos_obrigatorios: [{ requisito: "CNH", situacao: "talvez", evidencia: "" }],
      fonte: "extracao",
    });
    expect(result?.teto_aplicado).toBe(true);
    expect(result?.criterios).toHaveLength(1);
    expect(result?.requisitos_obrigatorios[0].situacao).toBe("sem_informacao");
    expect(readMatchResult({ criterios: [] })).toBeNull();
  });
});

describe("rótulos", () => {
  it("mostra fornecedor e modelo", () => {
    expect(modelLabel("gemini/gemini-2.5-flash")).toBe("Google Gemini · gemini-2.5-flash");
    expect(modelLabel("claude/claude-opus-5-5")).toBe("Claude (Anthropic) · claude-opus-5-5");
  });

  it("formata o tempo de experiência", () => {
    expect(formatMonths(70)).toBe("5 anos e 10 meses");
    expect(formatMonths(12)).toBe("1 ano");
    expect(formatMonths(1)).toBe("1 mês");
    expect(formatMonths(null)).toBe("Não calculado");
  });

  it("faixas do score", () => {
    expect(scoreTone(80)).toBe("positive");
    expect(scoreTone(50)).toBe("highlight");
    expect(scoreTone(40)).toBe("negative");
  });
});

describe("revisão do perfil (D-48)", () => {
  it("aplica as correções, mantém os contatos da leitura e marca como revisado", () => {
    const { data, errors } = readProfileForm(
      form({
        cargo_pretendido: "Operadora de caixa",
        disponibilidade: "Fins de semana",
        escolaridade: "superior_incompleto",
        "exp-0-empresa": "Mercado Bom Preço",
        "exp-0-cargo": "Operadora de caixa",
        "exp-0-inicio": "2021-03",
        "exp-0-atual": "on",
        "exp-0-atividades": "- Atendimento\nFechamento de caixa\natendimento",
        "exp-1-empresa": "",
        "curso-0-nome": "Atendimento",
        "curso-0-carga": "20",
        "curso-0-ano": "1800",
        competencias: "Comunicação\nAgilidade",
        nome: "Tentativa de trocar o nome",
      }),
      base,
    );
    expect(errors).toEqual({});
    expect(data.nome.valor).toBe("Maria (Fictício)");
    expect(data.cargo_pretendido).toEqual({ valor: "Operadora de caixa", confianca: "encontrado" });
    expect(data.escolaridade.nivel).toBe("superior_incompleto");
    expect(data.experiencias).toEqual([
      { empresa: "Mercado Bom Preço", cargo: "Operadora de caixa", inicio: "2021-03", fim: null, atual: true,
        atividades: ["Atendimento", "Fechamento de caixa"], confianca: "encontrado" },
    ]);
    expect(data.cursos[0]).toMatchObject({ nome: "Atendimento", carga_horaria_horas: 20, ano: null });
    expect(data.competencias.map((item) => item.valor)).toEqual(["Comunicação", "Agilidade"]);
    expect(data.informacoes_ausentes).toEqual(["Pretensão salarial"]);
  });

  it("remove linhas marcadas e recusa datas fora do formato", () => {
    const { data, errors } = readProfileForm(
      form({
        "exp-0-empresa": "Mercado",
        "exp-0-remover": "on",
        "exp-1-empresa": "Padaria",
        "exp-1-inicio": "03/2019",
      }),
      base,
    );
    expect(data.experiencias.map((exp) => exp.empresa)).toEqual(["Padaria"]);
    expect(errors.experiencias?.[0]).toContain("AAAA-MM");
  });
});
