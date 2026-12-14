import { closeReasonLabels, isCloseReason, type JobStatus } from "./rules";

/**
 * Histórico da vaga a partir do registro de auditoria (audit_logs).
 * Funções puras: a leitura fica em queries.ts, sob RLS (só o admin geral lê a auditoria).
 */

export type AuditRow = {
  id: number;
  occurred_at: string;
  actor_id: string | null;
  actor_role: string | null;
  action: string;
  table_name: string;
  changed_fields: string[] | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
};

export type JobHistoryEvent = {
  id: number;
  at: string;
  actor: string;
  text: string;
};

const roleLabels: Record<string, string> = {
  admin_geral: "admin geral",
  admin_unidade: "responsável",
  rh: "RH",
};

/** Campos de conteúdo, na ordem em que aparecem no formulário. */
const fieldLabels: Record<string, string> = {
  position_id: "cargo",
  title: "título",
  description: "descrição",
  required_requirements: "requisitos obrigatórios",
  desired_requirements: "requisitos desejáveis",
  competencies: "competências",
  education_level: "escolaridade",
  experience: "experiência",
};

function text(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

function statusText(from: JobStatus | null, to: JobStatus, data: Record<string, unknown>): string {
  if (to === "aberta") return from === "pausada" ? "reabriu a vaga" : "publicou a vaga";
  if (to === "pausada") return "pausou a vaga";
  if (to === "encerrada") {
    const reason = data.close_reason;
    const note = text(data.close_note);
    const label = isCloseReason(reason) ? closeReasonLabels[reason].toLowerCase() : null;
    return ["encerrou a vaga", label ? `: ${label}` : "", note ? ` (“${note}”)` : ""].join("");
  }
  return "voltou a vaga para rascunho";
}

function listFields(fields: string[]): string {
  const labels = Object.keys(fieldLabels)
    .filter((key) => fields.includes(key))
    .map((key) => fieldLabels[key]);
  if (labels.length <= 1) return labels[0] ?? "";
  return `${labels.slice(0, -1).join(", ")} e ${labels.at(-1)}`;
}

/** Uma linha da auditoria → uma ou mais frases; linhas sem nada a mostrar somem. */
function describe(
  row: AuditRow,
  lookups: { candidates: Map<string, string>; stages: Map<string, string> },
): string[] {
  const data = row.new_data ?? row.old_data ?? {};

  if (row.table_name === "jobs") {
    if (row.action === "INSERT") {
      const duplicated = text(data.duplicated_from) ? " (cópia de outra vaga)" : "";
      return [data.status === "aberta" ? `criou e publicou a vaga${duplicated}` : `criou a vaga como rascunho${duplicated}`];
    }
    if (row.action === "DELETE") return ["apagou a vaga"];

    const fields = row.changed_fields ?? [];
    const events: string[] = [];
    const edited = listFields(fields);
    if (edited) events.push(`editou ${edited}`);
    if (fields.includes("status") && row.new_data) {
      events.push(statusText((row.old_data?.status as JobStatus) ?? null, row.new_data.status as JobStatus, row.new_data));
    }
    return events;
  }

  if (row.table_name === "job_applications") {
    const candidate = lookups.candidates.get(String(data.candidate_id)) ?? "um candidato";
    if (row.action === "INSERT") return [`adicionou ${candidate}`];
    if (row.action === "DELETE") return [`retirou ${candidate} da vaga`];
    if (row.changed_fields?.includes("stage_id")) {
      const stage = lookups.stages.get(String(row.new_data?.stage_id)) ?? "outra etapa";
      return [`moveu ${candidate} para ${stage}`];
    }
    return [];
  }

  return [];
}

/** Monta o histórico, do mais recente para o mais antigo. */
export function buildJobHistory(
  rows: AuditRow[],
  lookups: { people: Map<string, string>; candidates: Map<string, string>; stages: Map<string, string> },
): JobHistoryEvent[] {
  return [...rows]
    .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at) || b.id - a.id)
    .flatMap((row) => {
      const name = row.actor_id ? (lookups.people.get(row.actor_id) ?? "Usuário removido") : "Sistema";
      const role = row.actor_id && row.actor_role ? roleLabels[row.actor_role] : undefined;
      const actor = role ? `${name} (${role})` : name;
      return describe(row, lookups).map((sentence, index) => ({
        id: row.id * 10 + index,
        at: row.occurred_at,
        actor,
        text: sentence,
      }));
    });
}
