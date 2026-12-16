import type { Metadata } from "next";

import { Wordmark } from "@/components/wordmark";
import { isDemo } from "@/lib/demo/mode";

import { ResumeForm } from "./resume-form";

export const metadata: Metadata = {
  title: "Envie seu currículo",
  description: "Envie seu currículo para as lojas da rede.",
};

/**
 * Página pública de envio de currículo (D-68). O WhatsApp da rede responde com
 * este link; o envio chega por e-mail à caixa de currículos.
 */
export default function SendResumePage() {
  return (
    <main className="flex flex-1 items-start justify-center px-4 py-10 sm:py-16">
      <div className="w-full max-w-md">
        <Wordmark />
        <div aria-hidden="true" className="mt-8 mb-5 h-2 w-24 rounded-sm bg-tag" />
        <h1 className="font-display text-4xl leading-tight font-extrabold">Envie seu currículo</h1>
        <p className="mt-3 text-ink-soft">
          Preencha os campos abaixo para encaminhar seu currículo à nossa equipe. Ele fica disponível para as lojas perto de
          você.
        </p>
        {isDemo ? (
          <p className="mt-4 rounded-md border border-line bg-sunken px-3 py-2 text-sm">
            Demonstração: você pode preencher e testar, mas o envio fica desligado. Use só dados inventados.
          </p>
        ) : null}
        <div className="mt-8">
          <ResumeForm />
        </div>
      </div>
    </main>
  );
}
