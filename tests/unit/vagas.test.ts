import { describe, expect, it } from "vitest";

import { canChangeStatus, hasJobFilters, isEditable, parseJobFilters, parseLines, readJobForm, validateJob } from "@/lib/jobs/rules";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const positionId = "11111111-1111-4111-8111-111111111111";

describe("situação da vaga (D-46)", () => {
  it("segue rascunho → aberta ⇄ pausada → encerrada", () => {
    expect(canChangeStatus("rascunho", "aberta")).toBe(true);
    expect(canChangeStatus("aberta", "pausada")).toBe(true);
    expect(canChangeStatus("pausada", "aberta")).toBe(true);
    expect(canChangeStatus("aberta", "encerrada")).toBe(true);
    expect(canChangeStatus("aberta", "rascunho")).toBe(false);
  });

  it("encerrada é definitiva", () => {
    expect(canChangeStatus("encerrada", "aberta")).toBe(false);
    expect(isEditable("encerrada")).toBe(false);
    expect(isEditable("pausada")).toBe(true);
  });
});

describe("formulário da vaga", () => {
  it("um item por linha, sem vazios, marcadores nem repetidos", () => {
    expect(parseLines("- Ensino médio\n\n• ensino médio\n  Disponibilidade  aos sábados \n")).toEqual([
      "Ensino médio",
      "Disponibilidade aos sábados",
    ]);
  });

  it("lê o formulário e ignora escolaridade inválida", () => {
    const input = readJobForm(form({ title: "  Operador  de caixa ", positionId, educationLevel: "doutorado", required: "A\nB" }));
    expect(input).toMatchObject({ title: "Operador de caixa", educationLevel: "", required: ["A", "B"] });
  });

  it("rascunho pode ficar sem cargo; publicar exige cargo", () => {
    const input = readJobForm(form({ title: "Repositor noturno" }));
    expect(validateJob(input, false)).toEqual({});
    expect(validateJob(input, true).positionId).toEqual(["Escolha o cargo para abrir a vaga."]);
    expect(validateJob({ ...input, positionId }, true)).toEqual({});
  });

  it("limita título e quantidade de itens", () => {
    const input = readJobForm(form({ title: "ab", required: Array.from({ length: 31 }, (_, i) => `Item ${i}`).join("\n") }));
    const errors = validateJob(input, false);
    expect(errors.title).toBeDefined();
    expect(errors.required).toEqual(["Use até 30 itens."]);
  });
});

describe("filtros de vagas", () => {
  it("sem filtro mostra as vagas em andamento", () => {
    const filters = parseJobFilters({});
    expect(filters.status).toBe("ativas");
    expect(hasJobFilters(filters)).toBe(false);
  });

  it("aceita situação, 'todas' e descarta valores inválidos", () => {
    expect(parseJobFilters({ situacao: "encerrada" }).status).toBe("encerrada");
    expect(parseJobFilters({ situacao: "todas" }).status).toBeNull();
    expect(parseJobFilters({ situacao: "x", cargo: "x", periodo: "5", unidade: "1" })).toMatchObject({
      status: "ativas",
      position: null,
      period: null,
      unit: null,
    });
  });
});
