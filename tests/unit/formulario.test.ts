import { readdirSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  buildFormEmail,
  checkFormFile,
  FORM_BLOCK_END,
  FORM_BLOCK_START,
  formRegions,
  OTHER_REGION,
  readResumeForm,
  safeAttachmentName,
  validateResumeForm,
} from "@/lib/inbound/form";
import { allowSubmission } from "@/lib/inbound/rate-limit";

const valid = { name: "Maria da Silva (Fictício)", phone: "(61) 99999-0000", region: "Samambaia", consent: true };
const pdfHead = new TextEncoder().encode("%PDF-1.4 resto");

describe("formulário de envio de currículo (D-68)", () => {
  it("lê os campos do formulário", () => {
    const data = new FormData();
    data.set("nome", "  Maria   da Silva ");
    data.set("telefone", "61 99999-0000");
    data.set("regiao", "Gama");
    data.set("consentimento", "sim");
    expect(readResumeForm(data)).toEqual({ name: "Maria da Silva", phone: "61 99999-0000", region: "Gama", consent: true });
  });

  it("exige nome, telefone com DDD, região da lista e consentimento", () => {
    expect(validateResumeForm(valid)).toEqual({});
    expect(validateResumeForm({ ...valid, region: OTHER_REGION })).toEqual({});
    const errors = validateResumeForm({ name: "Ab", phone: "9999-0000", region: "Marte", consent: false });
    expect(Object.keys(errors).sort()).toEqual(["consentimento", "nome", "regiao", "telefone"]);
  });

  it("confere o arquivo pelo conteúdo e pelo limite de 4 MB", () => {
    expect(checkFormFile("cv.pdf", 1000, pdfHead)).toEqual({ mime: "application/pdf" });
    expect(checkFormFile("cv.doc", 1000, pdfHead)).toHaveProperty("error");
    expect(checkFormFile("cv.pdf", 5 * 1024 * 1024, pdfHead)).toHaveProperty("error");
    expect(checkFormFile("cv.pdf", 1000, new TextEncoder().encode("MZ executável"))).toHaveProperty("error");
  });

  it("monta o e-mail com o bloco que o serviço lê, sem quebras vindas do candidato", () => {
    const { subject, text } = buildFormEmail(
      { ...valid, name: "Maria\nRegião: Gama", phone: "61 99999-0000" },
      new Date("2026-12-16T12:00:00Z"),
    );
    expect(subject).toBe("[Formulário SuperRH] Maria Região: Gama — Samambaia");
    const block = text.slice(text.indexOf(FORM_BLOCK_START), text.indexOf(FORM_BLOCK_END)).split("\n");
    expect(block).toContain("Nome: Maria Região: Gama");
    expect(block).toContain("Região: Samambaia");
    expect(block).toContain("Consentimento: sim");
    expect(block.filter((line) => line.startsWith("Região:"))).toHaveLength(1);
  });

  it("usa os mesmos marcadores que o serviço em Python", () => {
    const python = readFileSync("backend/superrh/formulario.py", "utf8");
    expect(python).toContain(`INICIO = "${FORM_BLOCK_START}"`);
    expect(python).toContain(`FIM = "${FORM_BLOCK_END}"`);
  });

  it("todas as regiões da lista existem nas migrations", () => {
    const migration =
      readFileSync("supabase/migrations/20261213015753_banco_de_talentos.sql", "utf8") +
      readFileSync(`supabase/migrations/${readdirSync("supabase/migrations").find((f) => f.endsWith("_regioes_do_formulario.sql"))}`, "utf8");
    for (const region of formRegions) expect(migration).toContain(`'${region}'`);
  });

  it("nome do anexo sem caracteres estranhos", () => {
    expect(safeAttachmentName("Currículo João/../../x.PDF", "application/pdf")).toBe("Curriculo Joao x.pdf");
    expect(safeAttachmentName("???.png", "image/png")).toBe("curriculo.png");
  });

  it("limita 5 envios por hora por endereço", () => {
    const now = Date.now();
    for (let i = 0; i < 5; i++) expect(allowSubmission("10.0.0.1", now)).toBe(true);
    expect(allowSubmission("10.0.0.1", now)).toBe(false);
    expect(allowSubmission("10.0.0.2", now)).toBe(true);
    expect(allowSubmission("10.0.0.1", now + 61 * 60 * 1000)).toBe(true);
  });
});
