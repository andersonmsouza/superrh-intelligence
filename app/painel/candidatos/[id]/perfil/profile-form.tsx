"use client";

import { useActionState, type ReactNode } from "react";

import { approveProfile } from "@/app/painel/ia/actions";
import { Button, Field, FormMessage, initialFormState, SelectField } from "@/components/form";
import { Badge } from "@/components/ui";
import { confidenceLabels, confidenceTone, type Confidence, type Extraction } from "@/lib/ai/rules";
import { educationLabels } from "@/lib/jobs/rules";

const textareaClass = "w-full rounded-md border border-line bg-paper px-3 py-2.5 text-base text-ink";
const BLANK_ROWS = 2;

function Hint({ confidence }: { confidence?: Confidence }) {
  return confidence ? (
    <span className="ml-2 align-middle">
      <Badge tone={confidenceTone[confidence]}>IA: {confidenceLabels[confidence]}</Badge>
    </span>
  ) : null;
}

function TextArea({ label, name, defaultValue, rows = 3, hint }: { label: ReactNode; name: string; defaultValue: string; rows?: number; hint?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`perfil-${name}`} className="text-sm font-semibold">
        {label}
      </label>
      <textarea id={`perfil-${name}`} name={name} rows={rows} defaultValue={defaultValue} className={textareaClass} />
      {hint ? <p className="text-sm text-ink-soft">{hint}</p> : null}
    </div>
  );
}

/** Revisão do perfil sugerido pela IA (D-48). Só o admin geral chega aqui; o banco confere de novo. */
export function ProfileForm({ candidateId, analysisId, data }: { candidateId: string; analysisId: string; data: Extraction }) {
  const [state, action, pending] = useActionState(approveProfile, initialFormState);
  const experiences = [...data.experiencias, ...Array.from({ length: BLANK_ROWS }, () => null)];
  const courses = [...data.cursos, ...Array.from({ length: BLANK_ROWS }, () => null)];

  return (
    <form action={action} className="flex flex-col gap-8" noValidate>
      <input type="hidden" name="candidateId" value={candidateId} />
      <input type="hidden" name="analysisId" value={analysisId} />

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-lg font-bold">Resumo do perfil</legend>
        <Field
          label={<>Cargo pretendido<Hint confidence={data.cargo_pretendido.confianca} /></>}
          name="cargo_pretendido"
          id="perfil-cargo"
          maxLength={120}
          defaultValue={data.cargo_pretendido.valor ?? ""}
        />
        <Field
          label={<>Disponibilidade<Hint confidence={data.disponibilidade.confianca} /></>}
          name="disponibilidade"
          id="perfil-disponibilidade"
          maxLength={200}
          defaultValue={data.disponibilidade.valor ?? ""}
        />
        <SelectField
          label={<>Escolaridade<Hint confidence={data.escolaridade.confianca} /></>}
          name="escolaridade"
          id="perfil-escolaridade"
          options={[{ value: "", label: "Não identificada" }, ...Object.entries(educationLabels).map(([value, label]) => ({ value, label }))]}
          defaultValue={data.escolaridade.nivel ?? ""}
        />
        <Field
          label="Detalhe da escolaridade"
          name="escolaridade_descricao"
          id="perfil-escolaridade-descricao"
          maxLength={200}
          defaultValue={data.escolaridade.descricao ?? ""}
        />
        <div className="sm:col-span-2">
          <TextArea label="Resumo" name="resumo" defaultValue={data.resumo ?? ""} />
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 text-lg font-bold">Experiências</legend>
        {state.fieldErrors?.experiencias ? <p className="text-sm font-medium text-offer">{state.fieldErrors.experiencias[0]}</p> : null}
        {experiences.map((exp, index) => (
          <div key={index} className="grid gap-3 rounded-md border border-line p-4 sm:grid-cols-2" role="group" aria-label={`Experiência ${index + 1}`}>
            <Field label={<>Empresa<Hint confidence={exp?.confianca} /></>} name={`exp-${index}-empresa`} id={`exp-${index}-empresa`} maxLength={160} defaultValue={exp?.empresa ?? ""} />
            <Field label="Cargo" name={`exp-${index}-cargo`} id={`exp-${index}-cargo`} maxLength={160} defaultValue={exp?.cargo ?? ""} />
            <Field label="Início (AAAA-MM)" name={`exp-${index}-inicio`} id={`exp-${index}-inicio`} maxLength={7} defaultValue={exp?.inicio ?? ""} />
            <Field label="Fim (AAAA-MM)" name={`exp-${index}-fim`} id={`exp-${index}-fim`} maxLength={7} defaultValue={exp?.fim ?? ""} />
            <div className="sm:col-span-2">
              <TextArea label="Atividades (uma por linha)" name={`exp-${index}-atividades`} defaultValue={exp?.atividades.join("\n") ?? ""} rows={2} />
            </div>
            <div className="flex flex-wrap gap-5 text-sm sm:col-span-2">
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" name={`exp-${index}-atual`} defaultChecked={exp?.atual} className="size-4" /> Emprego atual
              </label>
              {exp ? (
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" name={`exp-${index}-remover`} className="size-4" /> Remover esta experiência
                </label>
              ) : (
                <span className="text-ink-soft">Linha em branco para acrescentar uma experiência.</span>
              )}
            </div>
          </div>
        ))}
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 text-lg font-bold">Cursos</legend>
        {courses.map((course, index) => (
          <div key={index} className="grid gap-3 rounded-md border border-line p-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_6rem_6rem]" role="group" aria-label={`Curso ${index + 1}`}>
            <Field label={<>Curso<Hint confidence={course?.confianca} /></>} name={`curso-${index}-nome`} id={`curso-${index}-nome`} maxLength={160} defaultValue={course?.nome ?? ""} />
            <Field label="Instituição" name={`curso-${index}-instituicao`} id={`curso-${index}-instituicao`} maxLength={160} defaultValue={course?.instituicao ?? ""} />
            <Field label="Horas" name={`curso-${index}-carga`} id={`curso-${index}-carga`} inputMode="numeric" maxLength={5} defaultValue={course?.carga_horaria_horas?.toString() ?? ""} />
            <Field label="Ano" name={`curso-${index}-ano`} id={`curso-${index}-ano`} inputMode="numeric" maxLength={4} defaultValue={course?.ano?.toString() ?? ""} />
            {course ? (
              <label className="inline-flex items-center gap-2 text-sm sm:col-span-4">
                <input type="checkbox" name={`curso-${index}-remover`} className="size-4" /> Remover este curso
              </label>
            ) : null}
          </div>
        ))}
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-lg font-bold">Competências e certificações</legend>
        <TextArea label="Competências (uma por linha)" name="competencias" rows={5} defaultValue={data.competencias.map((item) => item.valor).join("\n")} />
        <TextArea label="Certificações (uma por linha)" name="certificacoes" rows={5} defaultValue={data.certificacoes.map((item) => item.valor).join("\n")} />
      </fieldset>

      <FormMessage state={state} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Aprovando…" : "Aprovar perfil"}
        </Button>
        <p className="text-sm text-ink-soft">O perfil aprovado passa a ser usado nas próximas comparações com vagas.</p>
      </div>
    </form>
  );
}
