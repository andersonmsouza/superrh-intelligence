"use client";

import { useActionState, useId, useState } from "react";

import { Button, Field, FormMessage, SelectField, initialFormState } from "@/components/form";
import { addEvaluation, createInterview, updateInterview } from "@/app/painel/vagas/recrutamento-actions";
import {
  MAX_EVALUATION,
  MAX_SUMMARY,
  interviewStatusLabels,
  ratingLabels,
  toLocalDateTimeValue,
  type InterviewStatus,
} from "@/lib/recruitment/rules";

const textareaClass =
  "w-full rounded-md border border-line bg-paper px-3 py-2.5 text-base text-ink aria-invalid:border-offer";

type Person = { id: string; full_name: string; active?: boolean };

type InterviewValues = {
  id?: string;
  status: InterviewStatus;
  scheduledAt: string | null;
  conductedAt: string | null;
  interviewerId: string | null;
  summary: string | null;
};

/**
 * Registro de entrevista (9.5, D-58): situação, datas, entrevistador e resumo.
 * Sem convite automático: quem combina a entrevista com o candidato é uma pessoa (D-17).
 */
export function InterviewForm({
  applicationId,
  unitId,
  team,
  interview,
  onDone,
}: {
  applicationId: string;
  unitId: string;
  team: Person[];
  interview?: InterviewValues;
  onDone?: () => void;
}) {
  const editing = Boolean(interview?.id);
  const [state, action, pending] = useActionState(editing ? updateInterview : createInterview, initialFormState);
  const [status, setStatus] = useState<InterviewStatus>(interview?.status ?? "marcada");
  const id = useId();
  const v = state.values;
  const errors = state.fieldErrors ?? {};

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="applicationId" value={applicationId} />
      <input type="hidden" name="unitId" value={unitId} />
      {interview?.id ? <input type="hidden" name="interviewId" value={interview.id} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          id={`${id}-situacao`}
          label="Situação"
          name="status"
          value={status}
          onChange={(event) => setStatus(event.target.value as InterviewStatus)}
          errors={errors.status}
          options={Object.entries(interviewStatusLabels).map(([value, label]) => ({ value, label }))}
        />
        <SelectField
          id={`${id}-entrevistador`}
          label="Entrevistador"
          name="interviewerId"
          defaultValue={v?.interviewerId ?? interview?.interviewerId ?? ""}
          errors={errors.interviewerId}
          options={[
            { value: "", label: "Não informado" },
            // Quem já é o entrevistador continua na lista mesmo se foi desativado:
            // editar a entrevista não troca o entrevistador sem querer.
            ...team
              .filter((person) => person.active !== false || person.id === interview?.interviewerId)
              .map((person) => ({ value: person.id, label: person.active === false ? `${person.full_name} (inativo)` : person.full_name })),
          ]}
        />
        <Field
          id={`${id}-marcada`}
          label={status === "marcada" ? "Marcada para (obrigatório)" : "Marcada para"}
          name="scheduledAt"
          type="datetime-local"
          required={status === "marcada"}
          defaultValue={v?.scheduledAt ?? toLocalDateTimeValue(interview?.scheduledAt)}
          errors={errors.scheduledAt}
        />
        <Field
          id={`${id}-realizada`}
          label={status === "realizada" ? "Aconteceu em (obrigatório)" : "Aconteceu em"}
          name="conductedAt"
          type="datetime-local"
          required={status === "realizada"}
          defaultValue={v?.conductedAt ?? toLocalDateTimeValue(interview?.conductedAt)}
          errors={errors.conductedAt}
        />
      </div>
      <Field
        id={`${id}-resumo`}
        label="Resumo"
        name="summary"
        hint="O que foi observado na conversa. Visível para a equipe da unidade."
        errors={errors.summary}
      >
        <textarea
          id={`${id}-resumo`}
          name="summary"
          rows={4}
          maxLength={MAX_SUMMARY}
          defaultValue={v?.summary ?? interview?.summary ?? ""}
          aria-invalid={errors.summary ? true : undefined}
          className={textareaClass}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : editing ? "Salvar entrevista" : "Registrar entrevista"}
        </Button>
        {onDone ? (
          <Button type="button" variant="secondary" onClick={onDone} disabled={pending}>
            Fechar
          </Button>
        ) : null}
      </div>
      <FormMessage state={state} />
    </form>
  );
}

/** Abre o formulário de edição de uma entrevista já registrada. */
export function EditInterview(props: { applicationId: string; unitId: string; team: Person[]; interview: InterviewValues }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
        Atualizar
      </Button>
    );
  }
  return (
    <div className="w-full rounded-md border border-line p-4">
      <InterviewForm {...props} onDone={() => setOpen(false)} />
    </div>
  );
}

/** Avaliação da candidatura: nota de 1 a 5 e comentário (9.6, D-58). */
export function EvaluationForm({ applicationId, candidateId, unitId }: { applicationId: string; candidateId: string; unitId: string }) {
  const [state, action, pending] = useActionState(addEvaluation, initialFormState);
  const id = useId();
  const errors = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="applicationId" value={applicationId} />
      <input type="hidden" name="candidateId" value={candidateId} />
      <input type="hidden" name="unitId" value={unitId} />
      <SelectField
        id={`${id}-nota`}
        label="Nota"
        name="rating"
        required
        defaultValue={state.status === "error" ? state.values?.rating ?? "" : ""}
        errors={errors.rating}
        options={[{ value: "", label: "Escolha de 1 a 5" }, ...Object.entries(ratingLabels).map(([value, label]) => ({ value, label }))]}
      />
      <Field id={`${id}-comentario`} label="Comentário" name="body" hint="Explique a nota. Visível para a equipe da unidade." errors={errors.body}>
        <textarea
          id={`${id}-comentario`}
          name="body"
          rows={3}
          required
          maxLength={MAX_EVALUATION}
          key={state.status === "success" ? state.message : "avaliacao"}
          defaultValue={state.status === "error" ? state.values?.body ?? "" : ""}
          aria-invalid={errors.body ? true : undefined}
          className={textareaClass}
        />
      </Field>
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : "Registrar avaliação"}
        </Button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
