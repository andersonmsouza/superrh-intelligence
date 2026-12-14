"use client";

import { useActionState } from "react";

import { Button, FormMessage, initialFormState } from "@/components/form";

import { addNote } from "../actions";

/** Observação da unidade ou anotação privada (D-22). */
export function NoteForm({ candidateId }: { candidateId: string }) {
  const [state, action, pending] = useActionState(addNote, initialFormState);
  const errors = state.fieldErrors?.body;

  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <input type="hidden" name="candidateId" value={candidateId} />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="observacao" className="text-sm font-semibold">
          Nova observação
        </label>
        <textarea
          id="observacao"
          name="body"
          rows={3}
          maxLength={2000}
          defaultValue={state.status === "error" ? state.values?.body : ""}
          aria-invalid={errors ? true : undefined}
          aria-describedby={errors ? "observacao-erro" : undefined}
          className="w-full rounded-md border border-line bg-paper px-3 py-2 text-base"
        />
        {errors ? (
          <p id="observacao-erro" className="text-sm font-medium text-offer">
            {errors[0]}
          </p>
        ) : null}
      </div>
      <fieldset className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <legend className="sr-only">Quem pode ver</legend>
        <label className="inline-flex items-center gap-2">
          <input type="radio" name="kind" value="observacao" defaultChecked className="size-4" />
          Equipe da unidade
        </label>
        <label className="inline-flex items-center gap-2">
          <input type="radio" name="kind" value="anotacao_privada" className="size-4" />
          Só eu (e o admin geral)
        </label>
      </fieldset>
      <FormMessage state={state} />
      <div>
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Salvando…" : "Salvar observação"}
        </Button>
      </div>
    </form>
  );
}
