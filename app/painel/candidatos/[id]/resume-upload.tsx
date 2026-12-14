"use client";

import { useRef, useState, useTransition } from "react";

import { Button, FormMessage, initialFormState, type FormState } from "@/components/form";
import { checkResumeFile, RESUME_ACCEPT, resumeExtension, resumeMimeFromName } from "@/lib/candidates/rules";
import { isDemo } from "@/lib/demo/mode";
import { createClient } from "@/lib/supabase/client";

import { registerResume } from "../actions";

/**
 * Envio do currículo (D-39). O arquivo vai do navegador direto para o bucket
 * privado, com a sessão do usuário (o RLS do Storage só aceita a pasta de um
 * candidato que ele pode ver). Depois o servidor confere o conteúdo e registra.
 */
export function ResumeUpload(props: { candidateId: string; hasCurrent: boolean }) {
  if (isDemo) {
    return (
      <p className="text-sm text-ink-soft">
        Na demonstração, o envio de currículos fica desativado, para que ninguém envie dados pessoais reais.
      </p>
    );
  }
  return <ResumeUploadForm {...props} />;
}

function ResumeUploadForm({ candidateId, hasCurrent }: { candidateId: string; hasCurrent: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<FormState>(initialFormState);
  const [makeCurrent, setMakeCurrent] = useState(true);
  const [pending, startTransition] = useTransition();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = inputRef.current?.files?.[0];
    if (!file) {
      setState({ status: "error", fieldErrors: { file: ["Escolha um arquivo."] } });
      return;
    }
    const problem = checkResumeFile(file);
    const mime = resumeMimeFromName(file.name);
    if (problem || !mime) {
      setState({ status: "error", fieldErrors: { file: [problem ?? "Formato não aceito."] } });
      return;
    }

    startTransition(async () => {
      const storageKey = `${candidateId}/${crypto.randomUUID()}.${resumeExtension(mime)}`;
      const { error } = await createClient()
        .storage.from("curriculos")
        .upload(storageKey, file, { contentType: mime, upsert: false });
      if (error) {
        setState({ status: "error", message: "Não foi possível enviar o arquivo. Tente de novo." });
        return;
      }
      const result = await registerResume({ candidateId, storageKey, filename: file.name, makeCurrent: !hasCurrent || makeCurrent });
      setState(result);
      if (result.status === "success" && inputRef.current) inputRef.current.value = "";
    });
  }

  const fileError = state.fieldErrors?.file;

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-md border border-dashed border-rail p-4" noValidate>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`arquivo-${candidateId}`} className="text-sm font-semibold">
          Enviar currículo
        </label>
        <input
          ref={inputRef}
          id={`arquivo-${candidateId}`}
          name="file"
          type="file"
          accept={RESUME_ACCEPT}
          aria-invalid={fileError ? true : undefined}
          aria-describedby={fileError ? `arquivo-${candidateId}-erro` : undefined}
          className="text-sm file:mr-3 file:rounded-md file:border file:border-line file:bg-surface file:px-3 file:py-2 file:text-sm file:font-semibold"
        />
        {fileError ? (
          <p id={`arquivo-${candidateId}-erro`} className="text-sm font-medium text-offer">
            {fileError[0]}
          </p>
        ) : null}
      </div>
      {hasCurrent ? (
        <label className="inline-flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={makeCurrent}
            onChange={(event) => setMakeCurrent(event.target.checked)}
            className="mt-0.5 size-4"
          />
          <span>
            Este currículo traz informações novas e passa a ser o vigente. O anterior fica guardado no histórico.
          </span>
        </label>
      ) : null}
      <FormMessage state={state} />
      <div>
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Enviando…" : "Enviar"}
        </Button>
      </div>
    </form>
  );
}
