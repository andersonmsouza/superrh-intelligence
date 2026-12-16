"use server";

import { headers } from "next/headers";

import type { FormState } from "@/components/form";
import { isDemo } from "@/lib/demo/mode";
import {
  buildFormEmail,
  checkFormFile,
  readResumeForm,
  safeAttachmentName,
  validateResumeForm,
} from "@/lib/inbound/form";
import { allowSubmission } from "@/lib/inbound/rate-limit";
import { formSendingConfigured, sendFormEmail } from "@/lib/inbound/send-form";

/**
 * Envio público de currículo (D-68). Não grava nada no banco: só confere os
 * dados e o arquivo e manda o e-mail para a caixa de currículos, que segue o
 * caminho do recebimento automático (n8n → serviço → IA).
 */
export async function submitResume(_prev: FormState, formData: FormData): Promise<FormState> {
  // Campo escondido: pessoas não preenchem, robôs costumam preencher.
  if (String(formData.get("site") ?? "")) {
    return { status: "success", message: "Currículo enviado. Obrigado!" };
  }

  const input = readResumeForm(formData);
  const values = { nome: input.name, telefone: input.phone, regiao: input.region };
  const fieldErrors: Record<string, string[]> = validateResumeForm(input);

  const file = formData.get("curriculo");
  let attachment: { filename: string; content: Buffer; contentType: string } | null = null;
  if (!(file instanceof File) || file.size === 0) {
    fieldErrors.curriculo = ["Anexe seu currículo."];
  } else {
    const content = Buffer.from(await file.arrayBuffer());
    const checked = checkFormFile(file.name, file.size, content.subarray(0, 16));
    if ("error" in checked) fieldErrors.curriculo = [checked.error];
    else attachment = { filename: safeAttachmentName(file.name, checked.mime), content, contentType: checked.mime };
  }

  if (Object.keys(fieldErrors).length || !attachment) {
    return { status: "error", message: "Confira os campos destacados.", fieldErrors, values };
  }

  if (isDemo) {
    return {
      status: "error",
      message:
        "Na demonstração, o envio fica desligado para que ninguém envie dados pessoais reais. No sistema da rede, o currículo chega à caixa de e-mail e é organizado pela IA.",
      values,
    };
  }
  if (!formSendingConfigured()) {
    return { status: "error", message: "O envio de currículos pelo site ainda não está disponível.", values };
  }

  const requestHeaders = await headers();
  const ip = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() || "desconhecido";
  if (!allowSubmission(ip)) {
    return { status: "error", message: "Muitos envios em pouco tempo. Tente de novo mais tarde.", values };
  }

  try {
    await sendFormEmail({ ...buildFormEmail(input, new Date()), attachment });
  } catch (error) {
    console.error("Formulário de currículo: falha no envio do e-mail", error instanceof Error ? error.message : error);
    return { status: "error", message: "Não foi possível enviar agora. Tente de novo em alguns minutos.", values };
  }
  return { status: "success", message: "Currículo enviado! Nossa equipe vai analisar e, se houver uma vaga compatível, entrará em contato." };
}
