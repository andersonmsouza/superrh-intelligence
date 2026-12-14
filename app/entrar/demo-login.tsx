"use client";

import { useActionState } from "react";

import { FormMessage, initialFormState } from "@/components/form";
import { demoPersonas } from "@/lib/demo/dataset";

import { enterDemo } from "./demo-actions";

const options = demoPersonas.filter((persona) => persona.login);

/** Entrada sem senha da demonstração (D-65): um botão por perfil fictício. */
export function DemoLogin() {
  const [state, action, pending] = useActionState(enterDemo, initialFormState);

  return (
    <form action={action} className="flex flex-col gap-3" aria-label="Entrar na demonstração">
      {options.map((persona) => (
        <button
          key={persona.key}
          type="submit"
          name="persona"
          value={persona.key}
          disabled={pending}
          className="group flex flex-col items-start gap-1 rounded-md border-2 border-line px-4 py-3 text-left transition hover:border-ink focus-visible:border-ink disabled:cursor-wait disabled:opacity-60"
        >
          <span className="flex w-full items-center justify-between gap-3">
            <span className="font-bold">Entrar como {persona.login!.title}</span>
            <span aria-hidden="true" className="text-lg transition group-hover:translate-x-0.5">
              →
            </span>
          </span>
          <span className="text-sm text-ink-soft">
            {persona.name.replace(" (Fictício)", "")} · {persona.login!.description}
          </span>
        </button>
      ))}
      {pending ? <p className="text-sm text-ink-soft" role="status">Preparando o acesso…</p> : null}
      <FormMessage state={state} />
    </form>
  );
}
