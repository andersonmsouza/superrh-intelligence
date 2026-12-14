import type { Database } from "@/lib/supabase/database.types";

/** Recebimento automático (Fase 8, D-53 e D-54): situação de cada item, em português. */

type ProcessingStatus = Database["public"]["Enums"]["processing_status"];
type BadgeTone = "neutral" | "positive" | "negative" | "highlight";

export type InboundItemState = {
  status: ProcessingStatus;
  hasHash: boolean;
  hasCandidate: boolean;
};

export function inboundStatus({ status, hasHash, hasCandidate }: InboundItemState): { label: string; tone: BadgeTone } {
  switch (status) {
    case "recebido":
    case "armazenado":
      return { label: "Na fila de leitura", tone: "neutral" };
    case "processando":
      return { label: "Lendo", tone: "neutral" };
    case "processado":
    case "analisado":
      return hasCandidate ? { label: "Lido e ligado ao candidato", tone: "positive" } : { label: "Lido", tone: "neutral" };
    case "erro":
      return { label: "Erro", tone: "negative" };
    case "sem_documento":
      return { label: "Sem anexo", tone: "highlight" };
    case "rejeitado":
      return hasHash ? { label: "Duplicado (descartado)", tone: "neutral" } : { label: "Arquivo não aceito", tone: "negative" };
  }
}

/** Pendências que pedem uma pessoa: erro, mensagem sem anexo e arquivo não aceito (duplicados se resolvem sozinhos). */
export const ATTENTION_STATUSES: ProcessingStatus[] = ["erro", "sem_documento", "rejeitado"];

export function needsAttention(item: { status: ProcessingStatus; resolvedAt: string | null; hasHash: boolean }) {
  if (item.resolvedAt) return false;
  if (item.status === "rejeitado") return !item.hasHash;
  return item.status === "erro" || item.status === "sem_documento";
}

/** "Nome <email>" → mostra como veio, só cortando o excesso. */
export function senderText(sender: string | null) {
  return sender ? (sender.length > 80 ? `${sender.slice(0, 77)}…` : sender) : "Remetente não informado";
}
