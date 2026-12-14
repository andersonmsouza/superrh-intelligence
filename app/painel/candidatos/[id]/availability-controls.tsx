"use client";

import { useActionState } from "react";

import { ConfirmButton } from "@/components/confirm-button";
import { Button, FormMessage, initialFormState, SelectField } from "@/components/form";
import { Badge } from "@/components/ui";

import { setAvailability } from "../actions";

type Row = { unitId: string; label: string; active: boolean; source: "regiao" | "manual" };

/** Liberação manual e revogação (admin geral, D-42). */
export function AvailabilityControls({
  candidateId,
  rows,
  units,
}: {
  candidateId: string;
  rows: Row[];
  units: { value: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(setAvailability, initialFormState);
  const activeIds = new Set(rows.filter((row) => row.active).map((row) => row.unitId));
  const available = units.filter((unit) => !activeIds.has(unit.value));

  return (
    <div className="flex flex-col gap-4">
      {rows.length ? (
        <ul className="flex flex-col gap-3 text-sm">
          {rows.map((row) => (
            <li key={row.unitId} className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className={`font-semibold ${row.active ? "" : "text-ink-soft line-through"}`}>{row.label}</span>
                {row.active ? (
                  <Badge>{row.source === "regiao" ? "Pela região" : "Manual"}</Badge>
                ) : (
                  <Badge tone="negative">Revogado</Badge>
                )}
              </div>
              {row.active ? (
                <form action={action}>
                  <input type="hidden" name="candidateId" value={candidateId} />
                  <input type="hidden" name="unitId" value={row.unitId} />
                  <input type="hidden" name="intent" value="revogar" />
                  <ConfirmButton
                    title="Revogar acesso?"
                    description={
                      <>
                        A unidade <strong className="text-ink">{row.label}</strong> deixa de ver este candidato, as
                        observações dela continuam guardadas. Você pode liberar de novo depois.
                      </>
                    }
                    confirmLabel="Revogar acesso"
                    disabled={pending}
                  >
                    Revogar
                  </ConfirmButton>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-soft">
          Nenhuma unidade tem acesso. Isso acontece quando a região não foi reconhecida ou não está ligada a uma unidade.
        </p>
      )}

      {available.length ? (
        <form action={action} className="flex flex-col gap-2 border-t border-line pt-4">
          <input type="hidden" name="candidateId" value={candidateId} />
          <input type="hidden" name="intent" value="liberar" />
          <SelectField
            label="Liberar para a unidade"
            name="unitId"
            id={`liberar-${candidateId}`}
            options={[{ value: "", label: "Escolha a unidade" }, ...available]}
            defaultValue=""
          />
          <div>
            <Button type="submit" variant="secondary" disabled={pending}>
              {pending ? "Salvando…" : "Liberar"}
            </Button>
          </div>
        </form>
      ) : null}
      <FormMessage state={state} />
    </div>
  );
}
