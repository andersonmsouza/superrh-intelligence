"use client";

import { useActionState, type ReactNode } from "react";

import { Button, Field, FormMessage, initialFormState, SelectField, type FormState } from "@/components/form";
import { educationLabels } from "@/lib/jobs/rules";

type Option = { value: string; label: string };

export type JobFormDefaults = {
  positionId: string;
  title: string;
  description: string;
  required: string;
  desired: string;
  competencies: string;
  educationLevel: string;
  experience: string;
};

const textareaClass =
  "w-full rounded-md border border-line bg-paper px-3 py-2.5 text-base text-ink aria-invalid:border-offer";

function TextArea({
  label,
  name,
  hint,
  rows = 4,
  defaultValue,
  errors,
}: {
  label: string;
  name: string;
  hint?: ReactNode;
  rows?: number;
  defaultValue?: string;
  errors?: string[];
}) {
  const id = `vaga-${name}`;
  const described = [hint ? `${id}-dica` : null, errors ? `${id}-erro` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <textarea
        id={id}
        name={name}
        rows={rows}
        defaultValue={defaultValue}
        aria-invalid={errors ? true : undefined}
        aria-describedby={described}
        className={textareaClass}
      />
      {hint ? (
        <p id={`${id}-dica`} className="text-sm text-ink-soft">
          {hint}
        </p>
      ) : null}
      {errors ? (
        <p id={`${id}-erro`} className="text-sm font-medium text-offer">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Formulário da vaga (criação e edição). Requisitos e competências: um item por linha.
 * `hidden` leva o id da vaga ou a situação; `units` só aparece para o admin geral ao criar.
 */
export function JobForm({
  action,
  defaults,
  positions,
  units,
  hidden,
  submit,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  defaults: JobFormDefaults;
  positions: Option[];
  units?: Option[];
  hidden?: Record<string, string>;
  submit: { label: string; intent?: string; primary?: boolean }[];
}) {
  const [state, formAction, pending] = useActionState(action, initialFormState);
  const value = (key: keyof JobFormDefaults) => state.values?.[key] ?? defaults[key];
  const errors = state.fieldErrors;

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      {Object.entries(hidden ?? {}).map(([name, hiddenValue]) => (
        <input key={name} type="hidden" name={name} value={hiddenValue} />
      ))}

      {units ? (
        <SelectField
          label="Unidade"
          name="unitId"
          id="vaga-unidade"
          options={[{ value: "", label: "Escolha a unidade" }, ...units]}
          defaultValue={state.values?.unitId ?? ""}
          errors={errors?.unitId}
        />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Cargo"
          name="positionId"
          id="vaga-cargo"
          options={[{ value: "", label: "Escolha o cargo" }, ...positions]}
          defaultValue={value("positionId")}
          errors={errors?.positionId}
        />
        <Field
          label="Título da vaga"
          name="title"
          id="vaga-titulo"
          maxLength={160}
          defaultValue={value("title")}
          errors={errors?.title}
          hint="Ex.: Operador(a) de caixa, turno da noite"
        />
      </div>

      <TextArea label="Descrição da função" name="description" rows={5} defaultValue={value("description")} errors={errors?.description} />

      <div className="grid gap-4 lg:grid-cols-2">
        <TextArea
          label="Requisitos obrigatórios"
          name="required"
          defaultValue={value("required")}
          errors={errors?.required}
          hint="Um por linha."
        />
        <TextArea
          label="Requisitos desejáveis"
          name="desired"
          defaultValue={value("desired")}
          errors={errors?.desired}
          hint="Um por linha."
        />
      </div>

      <TextArea
        label="Competências"
        name="competencies"
        rows={3}
        defaultValue={value("competencies")}
        errors={errors?.competencies}
        hint="Um por linha. Ex.: atendimento ao cliente, trabalho em equipe."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Escolaridade mínima"
          name="educationLevel"
          id="vaga-escolaridade"
          options={[
            { value: "", label: "Não exigida" },
            ...Object.entries(educationLabels).map(([key, label]) => ({ value: key, label })),
          ]}
          defaultValue={value("educationLevel")}
        />
        <Field
          label="Experiência necessária"
          name="experience"
          id="vaga-experiencia"
          maxLength={500}
          defaultValue={value("experience")}
          errors={errors?.experience}
          hint="Ex.: 6 meses em supermercado. Deixe em branco se não exigir."
        />
      </div>

      <FormMessage state={state} />

      <div className="flex flex-wrap gap-3">
        {submit.map((button) => (
          <Button
            key={button.label}
            type="submit"
            name="intent"
            value={button.intent ?? "salvar"}
            variant={button.primary ? "primary" : "secondary"}
            disabled={pending}
          >
            {pending ? "Salvando…" : button.label}
          </Button>
        ))}
      </div>
    </form>
  );
}
