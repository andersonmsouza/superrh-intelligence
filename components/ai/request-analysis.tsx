"use client";

import { useActionState } from "react";

import { requestAnalysis } from "@/app/painel/ia/actions";
import { Button, FormMessage, initialFormState } from "@/components/form";

/** Botão "Analisar" / "Reanalisar": põe o pedido na fila da IA. */
export function RequestAnalysis({
  type,
  target,
  label,
  variant = "secondary",
}: {
  type: "extracao" | "compatibilidade";
  target: string;
  label: string;
  variant?: "primary" | "secondary";
}) {
  const [state, action, pending] = useActionState(requestAnalysis, initialFormState);
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="target" value={target} />
      <div>
        <Button type="submit" variant={variant} disabled={pending}>
          {pending ? "Enviando…" : label}
        </Button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
