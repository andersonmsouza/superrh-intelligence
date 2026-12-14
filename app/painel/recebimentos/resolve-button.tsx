"use client";

import { useActionState } from "react";

import { Button, FormMessage, initialFormState } from "@/components/form";

import { resolveAttention } from "./actions";

export function ResolveButton({ resumeId, label }: { resumeId: string; label: string }) {
  const [state, action, pending] = useActionState(resolveAttention, initialFormState);
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="resumeId" value={resumeId} />
      <div>
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Salvando…" : "Marcar como resolvido"}
          <span className="sr-only"> ({label})</span>
        </Button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
