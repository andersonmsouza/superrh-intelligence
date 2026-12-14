"use client";

import { useActionState, useState } from "react";

import { Button, Field, FormMessage, SelectField, initialFormState } from "@/components/form";
import { outcomeLabels, type StageOutcome } from "@/lib/recruitment/rules";

import { createStage, updateStage } from "./actions";

/** Nova etapa: o admin geral escolhe se é padrão (com resultado) ou de uma unidade. */
export function NewStageForm({ units }: { units: { id: string; label: string }[] | null }) {
  const [state, action, pending] = useActionState(createStage, initialFormState);
  const [scope, setScope] = useState(state.values?.unitId ?? (units ? "padrao" : ""));
  const isGlobal = units !== null && scope === "padrao";
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      {units ? (
        <SelectField
          label="Vale para"
          name="unitId"
          id="nova-etapa-escopo"
          value={scope}
          onChange={(event) => setScope(event.target.value)}
          errors={state.fieldErrors?.unitId}
          options={[{ value: "padrao", label: "Todas as unidades (etapa padrão)" }, ...units.map((unit) => ({ value: unit.id, label: unit.label }))]}
        />
      ) : null}
      <Field label="Nome da etapa" name="name" id="nova-etapa" maxLength={80} defaultValue={state.values?.name} errors={state.fieldErrors?.name} />
      <Field
        label="Ordem no funil"
        name="position"
        id="nova-etapa-ordem"
        type="number"
        min={0}
        max={999}
        defaultValue={state.values?.position ?? "15"}
        hint="Números menores vêm antes. As etapas padrão usam 10, 20, 90…"
        errors={state.fieldErrors?.position}
      />
      {isGlobal ? (
        <SelectField
          label="Resultado"
          name="outcome"
          id="nova-etapa-resultado"
          defaultValue="em_andamento"
          options={Object.entries(outcomeLabels).map(([value, label]) => ({ value, label }))}
        />
      ) : (
        <p className="text-sm text-ink-soft">Etapas da unidade são sempre “em andamento”.</p>
      )}
      <FormMessage state={state} />
      <div>
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Criando…" : "Criar etapa"}
        </Button>
      </div>
    </form>
  );
}

export function StageForm({
  stage,
}: {
  stage: { id: string; name: string; position: number; outcome: StageOutcome; active: boolean; inUse: number };
}) {
  const [state, action, pending] = useActionState(updateStage, initialFormState);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_7rem]" noValidate>
      <input type="hidden" name="stageId" value={stage.id} />
      <Field
        label="Nome"
        name="name"
        id={`etapa-${stage.id}`}
        maxLength={80}
        defaultValue={state.values?.name ?? stage.name}
        errors={state.fieldErrors?.name}
      />
      <Field
        label="Ordem"
        name="position"
        id={`etapa-ordem-${stage.id}`}
        type="number"
        min={0}
        max={999}
        defaultValue={state.values?.position ?? String(stage.position)}
        errors={state.fieldErrors?.position}
      />
      <label className="inline-flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="active" defaultChecked={stage.active} className="size-4" />
        Ativa (aparece em “Mover para…”)
        {stage.inUse ? <span className="text-ink-soft">· {stage.inUse} candidatura(s) nela agora</span> : null}
      </label>
      <div className="sm:col-span-2">
        <FormMessage state={state} />
      </div>
      <div>
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Salvando…" : "Salvar"}
          <span className="sr-only"> {stage.name}</span>
        </Button>
      </div>
    </form>
  );
}
