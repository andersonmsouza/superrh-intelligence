"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef } from "react";

import { Button, Field, FormMessage, initialFormState, SelectField } from "@/components/form";
import { closeReasonLabels, type JobStatus } from "@/lib/jobs/rules";

import { changeJobStatus, duplicateJob } from "../actions";

/** Publicar, pausar, reabrir, encerrar (com motivo), editar e duplicar (D-46). */
export function JobStatusControls({ jobId, status }: { jobId: string; status: JobStatus }) {
  const [state, action, pending] = useActionState(changeJobStatus, initialFormState);
  const [closeState, closeAction, closing] = useActionState(changeJobStatus, initialFormState);
  const [copyState, copyAction, copying] = useActionState(duplicateJob, initialFormState);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // Encerrou: fecha a janela; a página já mostra a vaga encerrada.
  useEffect(() => {
    if (closeState.status === "success") dialogRef.current?.close();
  }, [closeState]);

  const simple = (to: JobStatus, label: string, variant: "primary" | "secondary" = "secondary") => (
    <form action={action}>
      <input type="hidden" name="jobId" value={jobId} />
      <input type="hidden" name="from" value={status} />
      <input type="hidden" name="to" value={to} />
      <Button type="submit" variant={variant} disabled={pending}>
        {label}
      </Button>
    </form>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {status === "rascunho" ? simple("aberta", "Publicar vaga", "primary") : null}
        {status === "aberta" ? simple("pausada", "Pausar") : null}
        {status === "pausada" ? simple("aberta", "Reabrir", "primary") : null}
        {status !== "encerrada" ? (
          <>
            <Link
              href={`/painel/vagas/${jobId}/editar`}
              className="inline-flex items-center rounded-md border border-line bg-paper px-4 py-2.5 text-sm font-bold hover:bg-line/40"
            >
              Editar
            </Link>
            <Button type="button" variant="danger" onClick={() => dialogRef.current?.showModal()}>
              Encerrar vaga
            </Button>
          </>
        ) : null}
        <form action={copyAction}>
          <input type="hidden" name="jobId" value={jobId} />
          <Button type="submit" variant="secondary" disabled={copying}>
            {copying ? "Duplicando…" : "Duplicar"}
          </Button>
        </form>
      </div>
      <FormMessage state={state} />
      {closeState.status === "success" ? <FormMessage state={closeState} /> : null}
      <FormMessage state={copyState} />

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-lg border border-line bg-surface p-0 text-ink shadow-xl"
      >
        <form action={closeAction} className="flex flex-col gap-4 p-5" noValidate>
          <h2 id={titleId} className="text-lg font-bold">
            Encerrar vaga?
          </h2>
          <p className="text-sm text-ink-soft">
            O encerramento é definitivo: a vaga e as candidaturas ficam no histórico. Para abrir de novo, use “Duplicar”.
          </p>
          <input type="hidden" name="jobId" value={jobId} />
          <input type="hidden" name="from" value={status} />
          <input type="hidden" name="to" value="encerrada" />
          <SelectField
            label="Motivo"
            name="closeReason"
            id={`motivo-${jobId}`}
            options={[
              { value: "", label: "Escolha o motivo" },
              ...Object.entries(closeReasonLabels).map(([value, label]) => ({ value, label })),
            ]}
            defaultValue=""
            errors={closeState.fieldErrors?.closeReason}
          />
          <Field
            label="Observação"
            name="closeNote"
            id={`observacao-encerramento-${jobId}`}
            maxLength={500}
            defaultValue={closeState.values?.closeNote}
            hint="Obrigatória quando o motivo for “Outro motivo”."
            errors={closeState.fieldErrors?.closeNote}
          />
          {closeState.status === "error" ? <FormMessage state={closeState} /> : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => dialogRef.current?.close()} autoFocus>
              Cancelar
            </Button>
            <Button type="submit" variant="destructive" disabled={closing}>
              {closing ? "Encerrando…" : "Encerrar vaga"}
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
