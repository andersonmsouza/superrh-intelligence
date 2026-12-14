import { describe, expect, it } from "vitest";

import { inboundStatus, needsAttention, senderText } from "@/lib/inbound/rules";

describe("recebimentos (D-53, D-54)", () => {
  it("descreve cada situação em português", () => {
    expect(inboundStatus({ status: "armazenado", hasHash: true, hasCandidate: false }).label).toBe("Na fila de leitura");
    expect(inboundStatus({ status: "analisado", hasHash: true, hasCandidate: true })).toEqual({
      label: "Lido e ligado ao candidato",
      tone: "positive",
    });
    expect(inboundStatus({ status: "rejeitado", hasHash: true, hasCandidate: true }).label).toBe("Duplicado (descartado)");
    expect(inboundStatus({ status: "rejeitado", hasHash: false, hasCandidate: false }).label).toBe("Arquivo não aceito");
    expect(inboundStatus({ status: "sem_documento", hasHash: false, hasCandidate: false }).label).toBe("Sem anexo");
  });

  it("pendência é erro, sem anexo ou arquivo não aceito ainda não resolvidos; duplicado não é", () => {
    expect(needsAttention({ status: "erro", resolvedAt: null, hasHash: true })).toBe(true);
    expect(needsAttention({ status: "sem_documento", resolvedAt: null, hasHash: false })).toBe(true);
    expect(needsAttention({ status: "rejeitado", resolvedAt: null, hasHash: false })).toBe(true);
    expect(needsAttention({ status: "rejeitado", resolvedAt: null, hasHash: true })).toBe(false);
    expect(needsAttention({ status: "erro", resolvedAt: "2026-12-13T10:00:00Z", hasHash: true })).toBe(false);
    expect(needsAttention({ status: "analisado", resolvedAt: null, hasHash: true })).toBe(false);
  });

  it("encurta remetentes longos", () => {
    expect(senderText(null)).toBe("Remetente não informado");
    expect(senderText("a".repeat(100))).toHaveLength(78);
  });
});
