"use client";

import { useActionState, useState } from "react";

import { Button, Field, FormMessage, initialFormState } from "@/components/form";
import { updatePassword } from "@/lib/auth/actions";
import { passwordRules } from "@/lib/auth/password";

export function PasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, initialFormState);
  const [password, setPassword] = useState("");

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <Field
        label="Nova senha"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        errors={state.fieldErrors?.password}
        hint={
          <ul className="grid gap-0.5">
            {passwordRules.map((rule) => {
              const ok = rule.test(password);
              return (
                <li key={rule.label} className={ok ? "text-ink" : undefined}>
                  <span aria-hidden="true">{ok ? "✓ " : "○ "}</span>
                  {rule.label}
                  <span className="sr-only">{ok ? " (cumprido)" : " (pendente)"}</span>
                </li>
              );
            })}
          </ul>
        }
      />
      <Field
        label="Repita a nova senha"
        name="confirmation"
        type="password"
        autoComplete="new-password"
        required
        errors={state.fieldErrors?.confirmation}
      />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending}>
        {pending ? "Salvando…" : "Salvar senha"}
      </Button>
    </form>
  );
}
