"use client";

import { useActionState, useState } from "react";

import { Button, Field, FormMessage, initialFormState, SelectField } from "@/components/form";

import { inviteUser } from "./actions";

type Option = { value: string; label: string };

/** Formulário de convite. As opções vêm do servidor conforme o papel de quem convida. */
export function InviteForm({ roles, units }: { roles: Option[]; units: Option[] }) {
  const [state, action, pending] = useActionState(inviteUser, initialFormState);
  const [role, setRole] = useState(roles[0]?.value ?? "");
  const needsUnit = units.length > 0 && role !== "admin_geral";

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Field label="Nome completo" name="fullName" autoComplete="off" required defaultValue={state.values?.fullName} errors={state.fieldErrors?.fullName} />
      <Field label="E-mail" name="email" type="email" autoComplete="off" required defaultValue={state.values?.email} errors={state.fieldErrors?.email} />
      {roles.length > 1 ? (
        <SelectField
          label="Papel"
          name="role"
          options={roles}
          value={role}
          onChange={(event) => setRole(event.target.value)}
          errors={state.fieldErrors?.role}
        />
      ) : (
        <input type="hidden" name="role" value={role} />
      )}
      {needsUnit ? (
        <SelectField label="Unidade" name="unitId" options={units} errors={state.fieldErrors?.unitId} />
      ) : null}
      <FormMessage state={state} />
      <Button type="submit" disabled={pending}>
        {pending ? "Enviando convite…" : "Enviar convite"}
      </Button>
    </form>
  );
}
