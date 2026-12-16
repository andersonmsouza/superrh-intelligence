"use client";

import { useActionState, useRef, useState, useTransition } from "react";

import { Button, Field, FormMessage, initialFormState, SelectField } from "@/components/form";
import { formatBytes } from "@/lib/candidates/rules";
import { FORM_ACCEPT, FORM_MAX_FILE_BYTES, formRegions, OTHER_REGION } from "@/lib/inbound/form";

import { submitResume } from "./actions";

const regionOptions = [
  { value: "", label: "Selecione" },
  ...formRegions.map((region) => ({ value: region, label: region })),
  { value: OTHER_REGION, label: "Outra localidade (fora do DF ou não listada)" },
];

/** Fotos acima disto são reduzidas no navegador antes do envio. */
const SHRINK_ABOVE = 1.5 * 1024 * 1024;
const MAX_SIDE = 2000;

/** Reduz uma foto (JPG/PNG) para JPEG de até 2000 px no lado maior. */
async function shrinkPhoto(file: File): Promise<File> {
  if (!/^image\/(jpeg|png)$/.test(file.type) || file.size <= SHRINK_ABOVE) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]*$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

export function ResumeForm() {
  const [state, action, pending] = useActionState(submitResume, initialFormState);
  const [preparing, startPreparing] = useTransition();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function choose(event: React.ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0] ?? null;
    setFileError(null);
    if (!chosen) return setFile(null);
    startPreparing(async () => {
      const ready = await shrinkPhoto(chosen);
      if (ready.size > FORM_MAX_FILE_BYTES) {
        setFile(null);
        setFileError("O arquivo passa de 4 MB. Envie um PDF menor ou uma foto.");
        if (inputRef.current) inputRef.current.value = "";
        return;
      }
      setFile(ready);
    });
  }

  function remove() {
    setFile(null);
    setFileError(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  function submit(formData: FormData) {
    if (file) formData.set("curriculo", file);
    action(formData);
  }

  if (state.status === "success") {
    return (
      <div className="flex flex-col gap-4">
        <FormMessage state={state} />
        <p className="text-sm text-ink-soft">Você já pode fechar esta página.</p>
      </div>
    );
  }

  const errors = state.fieldErrors ?? {};
  return (
    <form action={submit} className="flex flex-col gap-5" noValidate>
      <Field
        label="Nome completo"
        name="nome"
        autoComplete="name"
        required
        maxLength={200}
        defaultValue={state.values?.nome}
        errors={errors.nome}
      />
      <Field
        label="Telefone (WhatsApp)"
        name="telefone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="(61) 99999-0000"
        required
        maxLength={40}
        defaultValue={state.values?.telefone}
        errors={errors.telefone}
      />
      <SelectField
        label="De onde você está enviando o currículo?"
        name="regiao"
        required
        options={regionOptions}
        defaultValue={state.values?.regiao ?? ""}
        errors={errors.regiao}
      />

      <Field
        label="Currículo"
        name="curriculo"
        hint="PDF, Word (DOCX) ou uma foto do currículo (JPG ou PNG), até 4 MB."
        errors={fileError ? [fileError] : errors.curriculo}
      >
        <input
          ref={inputRef}
          id="curriculo"
          name="curriculo"
          type="file"
          accept={FORM_ACCEPT}
          required
          onChange={choose}
          aria-describedby="curriculo-dica"
          className="w-full rounded-md border border-line bg-paper px-3 py-2.5 text-base file:mr-3 file:rounded-sm file:border-0 file:bg-sunken file:px-3 file:py-1.5 file:font-semibold"
        />
      </Field>
      {preparing ? <p className="-mt-3 text-sm text-ink-soft">Preparando a foto…</p> : null}
      {file && !preparing ? (
        <div className="-mt-3 flex items-center justify-between gap-3 rounded-md border border-fresh/40 bg-fresh/10 px-3 py-2 text-sm">
          <span className="min-w-0 break-all">
            {file.name} · {formatBytes(file.size)}
          </span>
          <button type="button" onClick={remove} className="shrink-0 font-semibold underline underline-offset-4">
            Remover
          </button>
        </div>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            name="consentimento"
            value="sim"
            required
            aria-invalid={errors.consentimento ? true : undefined}
            className="mt-0.5 size-5 shrink-0 accent-ink"
          />
          <span>
            Concordo que a rede use meus dados e meu currículo para processos seletivos, conforme o aviso abaixo.
          </span>
        </label>
        {errors.consentimento ? <p className="text-sm font-medium text-offer">{errors.consentimento[0]}</p> : null}
        <details className="text-sm text-ink-soft">
          <summary className="cursor-pointer font-semibold">Como seus dados são usados</summary>
          <p className="mt-2">
            Seu nome, telefone, região e currículo ficam guardados com segurança e só a equipe de RH da rede tem acesso. Eles
            servem para encontrar vagas compatíveis nas lojas perto de você. Uma ferramenta de inteligência artificial ajuda a
            organizar o currículo, mas quem decide é sempre uma pessoa. Você pode pedir a exclusão dos seus dados a qualquer
            momento.
          </p>
        </details>
      </div>

      {/* Campo escondido contra robôs. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Não preencha
          <input type="text" name="site" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <FormMessage state={state} />
      <Button type="submit" disabled={pending || preparing}>
        {pending ? "Enviando…" : "Enviar currículo"}
      </Button>
      <p className="text-center text-sm text-ink-soft">Todos os campos são obrigatórios.</p>
    </form>
  );
}
