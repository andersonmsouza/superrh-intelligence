"use client";

import { useActionState, useState } from "react";

import { ConfirmButton } from "@/components/confirm-button";
import { Button, Field, FormMessage, initialFormState, SelectField } from "@/components/form";

import { setUserActive, updateUserProfile } from "./actions";

type Option = { value: string; label: string };

type Props = {
  user: { id: string; fullName: string; role: string; unitId: string | null; active: boolean };
  /** Só o admin geral altera papel e unidade. O banco confere de novo. */
  canChangeRole: boolean;
  roles: Option[];
  units: Option[];
};

export function UserRowActions({ user, canChangeRole, roles, units }: Props) {
  const [activeState, activeAction, activePending] = useActionState(setUserActive, initialFormState);
  const [editState, editAction, editPending] = useActionState(updateUserProfile, initialFormState);
  const [role, setRole] = useState(user.role);

  return (
    <div className="flex w-full flex-col gap-2 sm:w-80 sm:items-end">
      <form action={activeAction}>
        <input type="hidden" name="userId" value={user.id} />
        <input type="hidden" name="active" value={user.active ? "false" : "true"} />
        {user.active ? (
          <ConfirmButton
            title="Desativar acesso?"
            description={
              <>
                <strong className="text-ink">{user.fullName}</strong> perde o acesso na hora, inclusive em sessões já
                abertas. Os dados não são apagados e o acesso pode ser reativado depois.
              </>
            }
            confirmLabel="Desativar acesso"
            disabled={activePending}
          >
            {activePending ? "Salvando…" : "Desativar acesso"}
          </ConfirmButton>
        ) : (
          <Button type="submit" variant="secondary" disabled={activePending}>
            {activePending ? "Salvando…" : "Reativar acesso"}
          </Button>
        )}
      </form>
      <FormMessage state={activeState} />

      <details className="w-full rounded-md border border-line px-3 py-2 text-sm">
        <summary className="cursor-pointer font-semibold">Editar dados</summary>
        <form action={editAction} className="mt-3 flex flex-col gap-3" noValidate>
          <input type="hidden" name="userId" value={user.id} />
          <Field
            label="Nome completo"
            name="fullName"
            id={`nome-${user.id}`}
            defaultValue={user.fullName}
            required
            errors={editState.fieldErrors?.fullName}
          />
          {canChangeRole ? (
            <>
              <SelectField
                label="Papel"
                name="role"
                id={`papel-${user.id}`}
                options={roles}
                value={role}
                onChange={(event) => setRole(event.target.value)}
                errors={editState.fieldErrors?.role}
              />
              {role !== "admin_geral" ? (
                <SelectField
                  label="Unidade"
                  name="unitId"
                  id={`unidade-${user.id}`}
                  options={units}
                  defaultValue={user.unitId ?? undefined}
                  errors={editState.fieldErrors?.unitId}
                />
              ) : null}
            </>
          ) : null}
          <FormMessage state={editState} />
          <Button type="submit" variant="secondary" disabled={editPending}>
            {editPending ? "Salvando…" : "Salvar alterações"}
          </Button>
        </form>
      </details>
    </div>
  );
}
