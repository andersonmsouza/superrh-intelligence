import { describe, expect, it } from "vitest";

import { buildJobHistory, type AuditRow } from "@/lib/jobs/history";

const ana = "a0000000-0000-4000-8000-000000000001";
const cand = "c0000000-0000-4000-8000-000000000001";
const lookups = {
  people: new Map([[ana, "Ana Souza"]]),
  candidates: new Map([[cand, "Carlos Lima"]]),
  stages: new Map([["s2", "Entrevista"]]),
};

let next = 1;
function row(partial: Partial<AuditRow>): AuditRow {
  const id = next++;
  return {
    id,
    occurred_at: `2026-12-13T12:00:${String(id).padStart(2, "0")}Z`,
    actor_id: ana,
    actor_role: "rh",
    action: "UPDATE",
    table_name: "jobs",
    changed_fields: null,
    old_data: null,
    new_data: null,
    ...partial,
  };
}

describe("histórico da vaga", () => {
  it("descreve o ciclo completo, do mais recente ao mais antigo, com autor e perfil", () => {
    const rows = [
      row({ action: "INSERT", new_data: { status: "rascunho" } }),
      row({ changed_fields: ["opened_at", "status"], old_data: { status: "rascunho" }, new_data: { status: "aberta" } }),
      row({ table_name: "job_applications", action: "INSERT", new_data: { candidate_id: cand } }),
      row({ table_name: "job_applications", action: "DELETE", old_data: { candidate_id: cand } }),
      row({ changed_fields: ["status"], old_data: { status: "aberta" }, new_data: { status: "pausada" } }),
      row({ changed_fields: ["status"], old_data: { status: "pausada" }, new_data: { status: "aberta" } }),
      row({
        changed_fields: ["close_note", "close_reason", "closed_at", "status"],
        old_data: { status: "aberta" },
        new_data: { status: "encerrada", close_reason: "outro", close_note: "Loja em reforma" },
      }),
    ];
    expect(buildJobHistory(rows, lookups).map((e) => e.text)).toEqual([
      "encerrou a vaga: outro motivo (“Loja em reforma”)",
      "reabriu a vaga",
      "pausou a vaga",
      "retirou Carlos Lima da vaga",
      "adicionou Carlos Lima",
      "publicou a vaga",
      "criou a vaga como rascunho",
    ]);
    expect(buildJobHistory(rows, lookups)[0].actor).toBe("Ana Souza (RH)");
  });

  it("edição lista os campos alterados em português", () => {
    const [event] = buildJobHistory(
      [row({ changed_fields: ["experience", "title", "required_requirements"], new_data: { status: "aberta" } })],
      lookups,
    );
    expect(event.text).toBe("editou título, requisitos obrigatórios e experiência");
  });

  it("sem usuário é o sistema; perfil apagado continua aparecendo", () => {
    const events = buildJobHistory(
      [
        row({ actor_id: null, actor_role: "service_role", action: "INSERT", new_data: { status: "aberta" } }),
        row({ actor_id: "x", actor_role: "admin_geral", changed_fields: ["status"], new_data: { status: "pausada" } }),
      ],
      lookups,
    );
    expect(events.map((e) => e.actor)).toEqual(["Usuário removido (admin geral)", "Sistema"]);
    expect(events[1].text).toBe("criou e publicou a vaga");
  });

  it("ignora alterações sem nada a mostrar", () => {
    expect(buildJobHistory([row({ changed_fields: ["updated_at"] })], lookups)).toEqual([]);
  });
});
