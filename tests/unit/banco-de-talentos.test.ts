import { describe, expect, it } from "vitest";

import {
  candidatesHref,
  checkResumeFile,
  hasActiveFilters,
  matchesSignature,
  needsRegionReview,
  normalizeText,
  parseCandidateFilters,
  resumeMimeFromName,
  validateCandidate,
} from "@/lib/candidates/rules";

const valid = { fullName: "Ana Teste", email: "ana@example.com", phone: "", regionDeclared: "", desiredPosition: "" };

describe("cadastro de candidato", () => {
  it("aceita nome e e-mail, ou nome e telefone", () => {
    expect(validateCandidate(valid)).toEqual({});
    expect(validateCandidate({ ...valid, email: "", phone: "(61) 90000-0000" })).toEqual({});
  });

  it("exige um contato e valida formatos", () => {
    expect(validateCandidate({ ...valid, email: "" }).email).toEqual(["Informe e-mail ou telefone."]);
    expect(validateCandidate({ ...valid, email: "sem-arroba" }).email).toEqual(["E-mail inválido."]);
    expect(validateCandidate({ ...valid, phone: "1234" }).phone).toBeDefined();
    expect(validateCandidate({ ...valid, fullName: "Al" }).fullName).toBeDefined();
  });
});

describe("pesquisa e filtros", () => {
  it("normaliza como o banco: sem acento, minúsculas, só letras e números", () => {
    expect(normalizeText("  Conceição  d'Ávila ")).toBe("conceicao d avila");
    expect(normalizeText("100%_teste")).toBe("100 teste");
  });

  it("descarta valores inválidos da URL", () => {
    const filters = parseCandidateFilters({ regiao: "x", origem: "fax", periodo: "5", unidade: "7", pagina: "-3" });
    expect(filters).toMatchObject({ region: null, channel: null, period: null, unit: null, page: 1 });
    expect(hasActiveFilters(filters)).toBe(false);
  });

  it("mantém os filtros ao trocar de página", () => {
    const filters = parseCandidateFilters({ busca: "ana", revisao: "regiao", unidade: "04" });
    expect(candidatesHref(filters, 2)).toBe("/painel/candidatos?busca=ana&revisao=regiao&unidade=04&pagina=2");
    expect(candidatesHref(parseCandidateFilters({}), 1)).toBe("/painel/candidatos");
  });

  it("região ambígua ou não informada precisa de revisão", () => {
    expect(needsRegionReview("ambigua")).toBe(true);
    expect(needsRegionReview("nao_identificada")).toBe(true);
    expect(needsRegionReview("identificada")).toBe(false);
  });
});

describe("arquivos de currículo", () => {
  it("aceita só PDF, DOCX, JPG e PNG, até 10 MB", () => {
    expect(resumeMimeFromName("CV.PDF")).toBe("application/pdf");
    expect(resumeMimeFromName("cv.doc")).toBeNull();
    expect(checkResumeFile({ name: "cv.exe", size: 10 })).toMatch(/Formato/);
    expect(checkResumeFile({ name: "cv.pdf", size: 11 * 1024 * 1024 })).toMatch(/10 MB/);
    expect(checkResumeFile({ name: "cv.png", size: 2000 })).toBeNull();
  });

  it("confere a assinatura do conteúdo, não só a extensão", () => {
    const pdf = new TextEncoder().encode("%PDF-1.4 ...");
    const text = new TextEncoder().encode("isto não é um pdf");
    expect(matchesSignature(pdf, "application/pdf")).toBe(true);
    expect(matchesSignature(text, "application/pdf")).toBe(false);
    expect(matchesSignature(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "image/png")).toBe(true);
    expect(matchesSignature(new Uint8Array([0x50, 0x4b, 0x03, 0x04]), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")).toBe(true);
  });
});
