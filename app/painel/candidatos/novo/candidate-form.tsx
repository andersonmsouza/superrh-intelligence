"use client";

import Link from "next/link";
import { useActionState } from "react";

import { Button, Field, FormMessage, initialFormState } from "@/components/form";

import { registerCandidate, type RegisterState } from "../actions";

/** Cadastro manual de candidato. Validado aqui e de novo no banco. */
export function CandidateForm({ regions }: { regions: string[] }) {
  const [state, action, pending] = useActionState<RegisterState, FormData>(registerCandidate, initialFormState);
  const values = state.values ?? {};

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Field
        label="Nome completo"
        name="fullName"
        required
        maxLength={200}
        autoComplete="off"
        defaultValue={values.fullName}
        errors={state.fieldErrors?.fullName}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="E-mail"
          name="email"
          type="email"
          maxLength={320}
          autoComplete="off"
          defaultValue={values.email}
          errors={state.fieldErrors?.email}
          hint="E-mail ou telefone: pelo menos um."
        />
        <Field
          label="Telefone"
          name="phone"
          type="tel"
          maxLength={40}
          autoComplete="off"
          placeholder="(61) 90000-0000"
          defaultValue={values.phone}
          errors={state.fieldErrors?.phone}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Região onde mora"
          name="regionDeclared"
          maxLength={200}
          list="regioes-conhecidas"
          autoComplete="off"
          defaultValue={values.regionDeclared}
          errors={state.fieldErrors?.regionDeclared}
          hint="Como o candidato informou. O sistema reconhece variações, como “Ceilandia” ou “Samambaia DF”."
        />
        <Field
          label="Cargo pretendido"
          name="desiredPosition"
          maxLength={120}
          autoComplete="off"
          defaultValue={values.desiredPosition}
          errors={state.fieldErrors?.desiredPosition}
        />
      </div>
      <datalist id="regioes-conhecidas">
        {regions.map((region) => (
          <option key={region} value={region} />
        ))}
      </datalist>

      <FormMessage state={state} />
      {state.duplicateId ? (
        <p className="text-sm">
          <Link href={`/painel/candidatos/${state.duplicateId}`} className="font-semibold underline underline-offset-4">
            Abrir o cadastro existente
          </Link>
        </p>
      ) : null}

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Cadastrando…" : "Cadastrar"}
        </Button>
      </div>
    </form>
  );
}
