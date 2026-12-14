import { describe, expect, it } from "vitest";

import { buildDemoDataset, demoCandidates, demoJobs, demoPersonas, fakeResumePdf, demoResumeLines, scoreMatch } from "@/lib/demo/dataset";

/** Contexto fictício: ids determinísticos só para o teste. */
const id = (prefix: string, i: number) => `00000000-0000-4000-8000-${prefix}${String(i).padStart(11, "0")}`;
const names = (list: string[], prefix: string) => Object.fromEntries(list.map((name, i) => [name, id(prefix, i)]));
const ctx = {
  now: new Date("2026-12-14T12:00:00Z"),
  units: names(["01", "02", "03", "04", "05", "06"], "a"),
  regions: names(["Samambaia", "Ceilândia", "Sol Nascente/Pôr do Sol", "Recanto das Emas", "Riacho Fundo II", "Taguatinga"], "b"),
  positions: names(["Operador(a) de caixa", "Repositor(a)", "Fiscal de loja", "Açougueiro(a)", "Padeiro(a)", "Atendente de padaria"], "c"),
  stages: names(["Triagem", "Entrevista", "Aprovado", "Reprovado", "Desistente"], "d"),
  users: Object.fromEntries(demoPersonas.map((p, i) => [p.key, id("e", i)])),
};

describe("demonstração pública (D-65)", () => {
  const data = buildDemoDataset(ctx);

  it("todas as pessoas e candidatos são fictícios", () => {
    for (const person of demoPersonas) expect(person.name).toMatch(/\(Fictício\)$/);
    for (const candidate of data.candidates) {
      expect(candidate.full_name).toMatch(/\(Fictício\)$/);
      expect(candidate.email).toMatch(/@example\.com$/);
    }
    for (const job of data.jobs) expect(String(job.title)).toMatch(/\(Fictício\)$/);
  });

  it("cada candidatura é de um candidato disponível para a unidade da vaga", () => {
    const available = new Set(data.candidate_units.map((cu) => `${cu.candidate_id}:${cu.unit_id}`));
    for (const app of data.applications) expect(available.has(`${app.candidate_id}:${app.unit_id}`)).toBe(true);
  });

  it("o histórico começa em Triagem e termina na etapa atual", () => {
    for (const app of data.applications) {
      const steps = data.history.filter((h) => h.application_id === app.id);
      expect(steps[0].from_stage_id).toBeNull();
      expect(steps[0].to_stage_id).toBe(ctx.stages.Triagem);
      expect(steps.at(-1)!.to_stage_id).toBe(app.stage_id);
    }
  });

  it("reprovação e desistência têm motivo", () => {
    const needsReason = new Set([ctx.stages.Reprovado, ctx.stages.Desistente]);
    for (const step of data.history.filter((h) => needsReason.has(h.to_stage_id as string))) expect(step.reason).toBeTruthy();
  });

  it("vaga encerrada tem data e motivo; rascunho não tem candidatos", () => {
    for (const job of data.jobs) {
      if (job.status === "encerrada") expect(job.closed_at && job.close_reason).toBeTruthy();
      if (job.status === "rascunho") expect(data.applications.some((a) => a.job_id === job.id)).toBe(false);
    }
  });

  it("nota da comparação segue a fórmula do serviço, com teto quando falta obrigatório", () => {
    const job = demoJobs.find((j) => j.key === "caixa01")!;
    const bianca = demoCandidates.find((c) => c.n === 3)!;
    const app = job.applications.find((a) => a.candidate === 3)!;
    const { score, result } = scoreMatch(job, bianca, app.match!);
    expect(result.teto_aplicado).toBe(true);
    expect(score).toBe(40);
    expect(result.requisitos_obrigatorios_nao_atendidos).toEqual(["Disponibilidade aos fins de semana"]);

    const ana = demoCandidates.find((c) => c.n === 1)!;
    const strong = scoreMatch(job, ana, job.applications.find((a) => a.candidate === 1)!.match!);
    // (92·30 + 100·25 + 100·15 + 85·15 + 100·10 + 90·5) / 100 = 94.85 → 94.9
    expect(strong.score).toBe(94.9);
  });

  it("gera PDFs válidos e só ASCII para os currículos", () => {
    const pdf = new TextDecoder().decode(fakeResumePdf(demoResumeLines(demoCandidates[0])));
    expect(pdf.startsWith("%PDF-1.4")).toBe(true);
    expect(pdf.trimEnd().endsWith("%%EOF")).toBe(true);
    expect(/^[\x00-\x7F]*$/.test(pdf)).toBe(true);
  });
});
