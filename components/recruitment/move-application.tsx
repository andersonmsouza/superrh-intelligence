"use client";

import { useActionState, useId, useState } from "react";

import { Button, FormMessage, initialFormState } from "@/components/form";
import { moveApplication } from "@/app/painel/vagas/recrutamento-actions";
import { MAX_REASON, needsReason, outcomeLabels, type StageOutcome } from "@/lib/recruitment/rules";

type Stage = { id: string; name: string; outcome: StageOutcome };

/**
 * "Mover para…" (D-55): botão e lista, sem arrastar, para funcionar bem no celular
 * e com teclado. Reprovar ou registrar desistência pede o motivo.
 */
export function MoveApplication({
  applicationId,
  currentStageId,
  stages,
  candidateName,
  compact = false,
}: {
  applicationId: string;
  currentStageId: string | null;
  stages: Stage[];
  candidateName: string;
  compact?: boolean;
}) {
  const [state, action, pending] = useActionState(moveApplication, initialFormState);
  const [open, setOpen] = useState(!compact);
  const [stageId, setStageId] = useState("");
  const id = useId();
  const options = stages.filter((stage) => stage.id !== currentStageId);
  // Depois de mover, a etapa escolhida vira a atual e sai da lista.
  const selected = options.some((stage) => stage.id === stageId) ? stageId : "";
  const askReason = needsReason(options.find((stage) => stage.id === selected)?.outcome);

  if (!open) {
    return (
      <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
        Mover para…<span className="sr-only"> {candidateName}</span>
      </Button>
    );
  }

  return (
    <form action={action} className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-72">
      <input type="hidden" name="applicationId" value={applicationId} />
      <label htmlFor={`${id}-etapa`} className="text-sm font-semibold">
        Mover {candidateName} para
      </label>
      <select
        id={`${id}-etapa`}
        name="stageId"
        value={selected}
        onChange={(event) => setStageId(event.target.value)}
        required
        aria-invalid={state.fieldErrors?.stageId ? true : undefined}
        className="w-full rounded-md border border-line bg-paper px-3 py-2 text-sm"
      >
        <option value="">Escolha a etapa</option>
        {options.map((stage) => (
          <option key={stage.id} value={stage.id}>
            {stage.name}
            {/* O resultado só aparece quando o nome não o diz (ex.: "Contratado (aprovado)"). */}
            {stage.outcome !== "em_andamento" && stage.name.toLowerCase() !== outcomeLabels[stage.outcome].toLowerCase()
              ? ` (${outcomeLabels[stage.outcome].toLowerCase()})`
              : ""}
          </option>
        ))}
      </select>
      {askReason ? (
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-motivo`} className="text-sm font-semibold">
            Motivo (obrigatório)
          </label>
          <textarea
            id={`${id}-motivo`}
            name="reason"
            required
            maxLength={MAX_REASON}
            rows={2}
            defaultValue={state.values?.reason ?? ""}
            aria-invalid={state.fieldErrors?.reason ? true : undefined}
            aria-describedby={state.fieldErrors?.reason ? `${id}-motivo-erro` : `${id}-motivo-dica`}
            className="w-full rounded-md border border-line bg-paper px-3 py-2 text-sm"
          />
          {state.fieldErrors?.reason ? (
            <p id={`${id}-motivo-erro`} className="text-sm font-medium text-offer">
              {state.fieldErrors.reason[0]}
            </p>
          ) : (
            <p id={`${id}-motivo-dica`} className="text-xs text-ink-soft">
              Curto e objetivo. Fica no histórico da candidatura e entra nos indicadores, sem o nome do candidato.
            </p>
          )}
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending || !selected}>
          {pending ? "Movendo…" : "Mover"}
        </Button>
        {compact ? (
          <Button type="button" variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
            Cancelar
          </Button>
        ) : null}
      </div>
      <FormMessage state={state} />
    </form>
  );
}
