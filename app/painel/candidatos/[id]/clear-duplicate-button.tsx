"use client";

import { useActionState } from "react";

import { Button, FormMessage, initialFormState } from "@/components/form";

import { clearDuplicate } from "../actions";

export function ClearDuplicateButton({ candidateId }: { candidateId: string }) {
  const [state, action, pending] = useActionState(clearDuplicate, initialFormState);
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="candidateId" value={candidateId} />
      <div>
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Salvando…" : "Não é duplicata"}
        </Button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
