import { Badge } from "@/components/ui";
import { jobStatusText, scoreTone, type AiJobStatus } from "@/lib/ai/rules";

/** Nota de compatibilidade (0 a 100). O número sempre aparece; a cor só reforça. */
export function ScoreBadge({ score, ceiling }: { score: number; ceiling?: boolean }) {
  const value = Number.isInteger(score) ? String(score) : score.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  return (
    <span className="inline-flex items-center gap-1.5">
      <Badge tone={scoreTone(score)}>
        <span className="tabular-nums">{value}</span>
        <span className="sr-only"> de 100</span>
        <span aria-hidden>/100</span>
      </Badge>
      {ceiling ? <span className="text-xs text-offer">teto: requisito obrigatório não atendido</span> : null}
    </span>
  );
}

/** Situação curta da fila para listas. */
export function QueueBadge({ status }: { status: AiJobStatus }) {
  if (status === "concluido") return null;
  return <Badge tone={status === "erro" ? "negative" : "neutral"}>{jobStatusText[status]}</Badge>;
}
