"use client";

import { useActionState } from "react";

import { Button, Field, FormMessage, initialFormState } from "@/components/form";

import { updateUnit } from "./actions";

/** Edição de nome e localização de uma unidade. */
export function UnitForm({ unit }: { unit: { id: string; code: string; name: string; location: string | null } }) {
  const [state, action, pending] = useActionState(updateUnit, initialFormState);

  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <input type="hidden" name="unitId" value={unit.id} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label="Nome"
          name="name"
          id={`nome-${unit.code}`}
          required
          maxLength={80}
          defaultValue={state.values?.name ?? unit.name}
          errors={state.fieldErrors?.name}
        />
        <Field
          label="Localização"
          name="location"
          id={`local-${unit.code}`}
          maxLength={80}
          defaultValue={state.values?.location ?? unit.location ?? ""}
          errors={state.fieldErrors?.location}
        />
      </div>
      <FormMessage state={state} />
      <div>
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Salvando…" : "Salvar"}
        </Button>
      </div>
    </form>
  );
}
