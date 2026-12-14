"use client";

import { useActionState } from "react";

import { Button, Field, FormMessage, initialFormState } from "@/components/form";

import { createRegion, updateRegion } from "./actions";

export function NewRegionForm() {
  const [state, action, pending] = useActionState(createRegion, initialFormState);
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <Field label="Nome" name="name" id="nova-regiao" maxLength={120} defaultValue={state.values?.name} errors={state.fieldErrors?.name} />
      <Field
        label="Outras formas de escrever"
        name="aliases"
        id="nova-regiao-variacoes"
        defaultValue={state.values?.aliases}
        errors={state.fieldErrors?.aliases}
        hint="Separadas por vírgula. Acentos, maiúsculas e “DF” já são ignorados."
      />
      <FormMessage state={state} />
      <div>
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Criando…" : "Criar região"}
        </Button>
      </div>
    </form>
  );
}

type Props = {
  region: { id: string; name: string; aliases: string[]; active: boolean; unitIds: string[] };
  units: { id: string; code: string; name: string }[];
};

export function RegionForm({ region, units }: Props) {
  const [state, action, pending] = useActionState(updateRegion, initialFormState);
  const idPrefix = `regiao-${region.id}`;

  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <input type="hidden" name="regionId" value={region.id} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nome" name="name" id={`${idPrefix}-nome`} maxLength={120} defaultValue={state.values?.name ?? region.name} errors={state.fieldErrors?.name} />
        <Field
          label="Outras formas de escrever"
          name="aliases"
          id={`${idPrefix}-variacoes`}
          defaultValue={state.values?.aliases ?? region.aliases.join(", ")}
          errors={state.fieldErrors?.aliases}
        />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">Unidades que recebem candidatos desta região</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {units.map((unit) => (
            <label key={unit.id} className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" name="unitIds" value={unit.id} defaultChecked={region.unitIds.includes(unit.id)} className="size-4" />
              {unit.code} · {unit.name}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="inline-flex items-center gap-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={region.active} className="size-4" />
        Região ativa (usada para reconhecer novos cadastros)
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
