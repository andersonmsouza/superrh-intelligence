"use client";

import { useActionState } from "react";

import { Button, Field, FormMessage, initialFormState } from "@/components/form";
import { requestPasswordReset } from "@/lib/auth/actions";
import { ButtonLink } from "@/components/ui";

export function ResetForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, initialFormState);

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <Field
        label="E-mail"
        name="email"
        type="email"
        autoComplete="email"
        required
        errors={state.fieldErrors?.email}
      />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending || state.status === "success"}>
        {pending ? "Enviando…" : "Enviar link"}
      </Button>
      <ButtonLink href="/entrar" size="sm">
        Voltar para entrar
      </ButtonLink>
    </form>
  );
}
