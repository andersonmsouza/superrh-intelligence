"use client";

import { useActionState } from "react";

import { Button, Field, FormMessage, initialFormState } from "@/components/form";

import { createPosition, updatePosition } from "../actions";

export function NewPositionForm() {
  const [state, action, pending] = useActionState(createPosition, initialFormState);
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <Field label="Nome do cargo" name="name" id="novo-cargo" maxLength={80} defaultValue={state.values?.name} errors={state.fieldErrors?.name} />
      <FormMessage state={state} />
      <div>
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Criando…" : "Criar cargo"}
        </Button>
      </div>
    </form>
  );
}

export function PositionForm({ position }: { position: { id: string; name: string; active: boolean } }) {
  const [state, action, pending] = useActionState(updatePosition, initialFormState);
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <input type="hidden" name="positionId" value={position.id} />
      <Field
        label="Nome do cargo"
        name="name"
        id={`cargo-${position.id}`}
        maxLength={80}
        defaultValue={state.values?.name ?? position.name}
        errors={state.fieldErrors?.name}
      />
      <label className="inline-flex items-center gap-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={position.active} className="size-4" />
        Ativo (disponível para vagas novas)
      </label>
      <FormMessage state={state} />
      <div>
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Salvando…" : "Salvar"}
        </Button>
      </div>
    </form>
  );
}
