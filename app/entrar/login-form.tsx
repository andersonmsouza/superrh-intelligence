"use client";

import { useActionState } from "react";

import { Button, Field, FormMessage, initialFormState } from "@/components/form";
import { signIn } from "@/lib/auth/actions";
import { ButtonLink } from "@/components/ui";

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, initialFormState);

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <Field
        label="E-mail"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.values?.email}
      />
      <Field label="Senha" name="password" type="password" autoComplete="current-password" required />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </Button>
      <ButtonLink href="/recuperar-senha" size="sm">
        Esqueci minha senha
      </ButtonLink>
    </form>
  );
}
