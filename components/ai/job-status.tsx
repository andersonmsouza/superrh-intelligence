import { jobStatusText, type AiJobStatus } from "@/lib/ai/rules";

/** Situação do pedido na fila da IA, com aviso se demorar (serviço desligado?). */
export function JobStatus({
  job,
  stale,
}: {
  job: { status: AiJobStatus; error_message?: string | null; error?: string | null } | null;
  stale?: boolean;
}) {
  if (!job || job.status === "concluido") return null;
  const error = job.error_message ?? job.error;
  if (job.status === "erro") {
    return (
      <p role="alert" className="rounded-md border border-offer/40 bg-offer/10 px-3 py-2 text-sm">
        <strong>{jobStatusText.erro}.</strong> {error ?? "Tente de novo."}
      </p>
    );
  }
  return (
    <p role="status" className="flex items-center gap-2 rounded-md border border-line bg-sunken px-3 py-2 text-sm">
      <span aria-hidden className="size-2 animate-pulse rounded-full bg-tag" />
      <span>
        <strong>{jobStatusText[job.status]}.</strong>{" "}
        {stale
          ? "Está demorando mais que o normal: confira se o serviço de processamento está ligado."
          : "A página atualiza sozinha."}
        {error ? ` Última tentativa: ${error}` : ""}
      </span>
    </p>
  );
}
