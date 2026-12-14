"use client";

import { useActionState } from "react";

import { Button, Field, FormMessage, initialFormState, SelectField } from "@/components/form";

import { updateCandidate } from "../actions";

type Props = {
  candidate: {
    id: string;
    fullName: string;
    email: string;
    phone: string;
    regionDeclared: string;
    desiredPosition: string;
    regionId: string;
  };
  regions: { value: string; label: string }[];
};

/** Correção do cadastro central (só admin geral, D-40). Toda alteração é auditada. */
export function CandidateEditForm({ candidate, regions }: Props) {
  const [state, action, pending] = useActionState(updateCandidate, initialFormState);
  const values = state.values;
  const errors = state.fieldErrors;

  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <input type="hidden" name="candidateId" value={candidate.id} />
      <Field label="Nome completo" name="fullName" id="editar-nome" defaultValue={values?.fullName ?? candidate.fullName} errors={errors?.fullName} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="E-mail" name="email" id="editar-email" type="email" defaultValue={values?.email ?? candidate.email} errors={errors?.email} />
        <Field label="Telefone" name="phone" id="editar-telefone" type="tel" defaultValue={values?.phone ?? candidate.phone} errors={errors?.phone} />
        <Field
          label="Região informada"
          name="regionDeclared"
          id="editar-regiao-informada"
          defaultValue={values?.regionDeclared ?? candidate.regionDeclared}
          errors={errors?.regionDeclared}
        />
        <SelectField
          label="Região considerada"
          name="regionId"
          id="editar-regiao"
          defaultValue={values?.regionId ?? candidate.regionId}
          options={[{ value: "", label: "Sem região (fica para revisão)" }, ...regions]}
          errors={errors?.regionId}
        />
      </div>
      <Field
        label="Cargo pretendido"
        name="desiredPosition"
        id="editar-cargo"
        defaultValue={values?.desiredPosition ?? candidate.desiredPosition}
        errors={errors?.desiredPosition}
      />
      <p className="text-sm text-ink-soft">
        Escolher a região libera o candidato para as unidades ligadas a ela. Liberações já feitas não são retiradas.
      </p>
      <FormMessage state={state} />
      <div>
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Salvando…" : "Salvar correções"}
        </Button>
      </div>
    </form>
  );
}
