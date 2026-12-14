"use client";

import { useActionState } from "react";

import { ConfirmButton } from "@/components/confirm-button";
import { Button, FormMessage, initialFormState } from "@/components/form";

import { addApplication, removeApplication } from "../actions";

/** Retira um candidato colocado na vaga por engano (só na etapa inicial). */
export function RemoveApplication({ applicationId, candidateName }: { applicationId: string; candidateName: string }) {
  const [state, action, pending] = useActionState(removeApplication, initialFormState);
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="applicationId" value={applicationId} />
      <ConfirmButton
        title="Retirar da vaga?"
        description={
          <>
            <strong className="text-ink">{candidateName}</strong> sai desta vaga. O cadastro no banco de talentos não muda.
          </>
        }
        confirmLabel="Retirar da vaga"
        variant="secondary"
        disabled={pending}
      >
        Retirar
      </ConfirmButton>
      {state.status === "error" ? <FormMessage state={state} /> : null}
    </form>
  );
}

/** Adiciona um candidato (já liberado para a unidade) à vaga aberta. */
export function AddApplication({
  jobId,
  unitId,
  candidate,
}: {
  jobId: string;
  unitId: string;
  candidate: { id: string; fullName: string };
}) {
  const [state, action, pending] = useActionState(addApplication, initialFormState);
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="jobId" value={jobId} />
      <input type="hidden" name="unitId" value={unitId} />
      <input type="hidden" name="candidateId" value={candidate.id} />
      <Button type="submit" variant="secondary" disabled={pending || state.status === "success"}>
        {state.status === "success" ? "Adicionado" : pending ? "Adicionando…" : "Adicionar"}
        <span className="sr-only"> {candidate.fullName}</span>
      </Button>
      {state.status === "error" ? <FormMessage state={state} /> : null}
    </form>
  );
}
