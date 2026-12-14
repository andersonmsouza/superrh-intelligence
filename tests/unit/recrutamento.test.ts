import { describe, expect, it } from "vitest";

import {
  cleanMultiline,
  emptyMetrics,
  formatDays,
  formatPercent,
  metricsCsv,
  needsReason,
  parseLocalDateTime,
  parsePeriod,
  parseRating,
  periodStart,
  readMetrics,
  toLocalDateTimeValue,
  withConversion,
  type FunnelStage,
} from "@/lib/recruitment/rules";

const stage = (nome: string, resultado: FunnelStage["resultado"], alcancaram: number, posicao: number): FunnelStage => ({
  id: nome,
  nome,
  posicao,
  resultado,
  unidade: null,
  ativa: true,
  atuais: 0,
  alcancaram,
  dias_na_etapa: null,
});

describe("movimentação (D-55)", () => {
  it("só reprovar e desistir exigem motivo", () => {
    expect(needsReason("reprovado")).toBe(true);
    expect(needsReason("desistente")).toBe(true);
    expect(needsReason("aprovado")).toBe(false);
    expect(needsReason("em_andamento")).toBe(false);
    expect(needsReason(undefined)).toBe(false);
  });
});

describe("entrevistas e avaliações (D-58)", () => {
  it("lê data e hora em horário de Brasília e volta para o campo", () => {
    const iso = parseLocalDateTime("2026-12-15T14:30");
    expect(iso).toBe("2026-12-15T17:30:00.000Z");
    expect(toLocalDateTimeValue(iso)).toBe("2026-12-15T14:30");
    expect(parseLocalDateTime("15/12/2026 14:30")).toBeNull();
    expect(parseLocalDateTime("")).toBeNull();
  });

  it("aceita só notas inteiras de 1 a 5", () => {
    expect(parseRating("4")).toBe(4);
    expect(parseRating("0")).toBeNull();
    expect(parseRating("6")).toBeNull();
    expect(parseRating("3.5")).toBeNull();
  });

  it("mantém parágrafos e tira espaços sobrando", () => {
    expect(cleanMultiline("  Boa   conversa \r\n\r\n\r\n Chegou no horário  ", 100)).toBe("Boa conversa\n\nChegou no horário");
  });
});

describe("indicadores (D-57)", () => {
  it("calcula a conversão entre etapas em andamento e a parte de cada resultado", () => {
    const funnel = withConversion([
      stage("Triagem", "em_andamento", 10, 10),
      stage("Entrevista", "em_andamento", 4, 20),
      stage("Aprovado", "aprovado", 1, 90),
      stage("Reprovado", "reprovado", 5, 91),
    ]);
    expect(funnel.map((item) => item.conversao)).toEqual([null, 0.4, 0.1, 0.5]);
    expect(formatPercent(0.4)).toBe("40%");
    expect(formatPercent(null)).toBe("—");
  });

  it("formata dias e períodos", () => {
    expect(formatDays(null)).toBe("—");
    expect(formatDays(1)).toBe("1 dia");
    expect(formatDays(2.5)).toBe("2,5 dias");
    expect(parsePeriod("30")).toBe("30");
    expect(parsePeriod("qualquer")).toBe("90");
    expect(periodStart("tudo")).toBeNull();
    expect(periodStart("30", Date.UTC(2026, 11, 31))).toBe("2026-12-01T00:00:00.000Z");
  });

  it("lê o JSON do banco com padrões, sem quebrar", () => {
    expect(readMetrics(null)).toEqual(emptyMetrics);
    expect(readMetrics({ candidaturas: 3, vagas: { aberta: 2 } }).vagas).toEqual({ ...emptyMetrics.vagas, aberta: 2 });
    expect(readMetrics({ em_vaga_encerrada: { candidaturas: 2 } }).em_vaga_encerrada).toEqual({
      candidaturas: 2,
      entrevistas_marcadas: 0,
    });
  });

  it("CSV só com números, decimal com vírgula e sem fórmulas", () => {
    const csv = metricsCsv(
      {
        ...emptyMetrics,
        vagas: { ...emptyMetrics.vagas, aberta: 2, dias_para_preencher: 12.5 },
        em_vaga_encerrada: { candidaturas: 4, entrevistas_marcadas: 1 },
        regioes: [{ regiao: "=Samambaia", total: 3 }],
      },
      { unidade: "Unidade 01 · Teste", periodo: "Últimos 90 dias" },
    );
    expect(csv.split("\r\n")[0]).toBe("seção;indicador;valor");
    expect(csv).toContain("vagas;abertas;2");
    expect(csv).toContain("vagas;dias médios para preencher;12,5");
    expect(csv).toContain("vagas encerradas;candidaturas que ficaram em andamento;4");
    expect(csv).toContain("disponíveis por região;'=Samambaia;3");
    expect(csv).not.toMatch(/@|example\.com/);
  });
});
