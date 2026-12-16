import "server-only";

import nodemailer, { type Transporter } from "nodemailer";

/**
 * Envio do formulário de currículo (D-68) para a caixa de currículos, pela
 * própria conta Gmail que a recebe (SMTP com senha de app). Só no servidor:
 * a senha de app nunca vai para o navegador.
 *
 * Variáveis (só servidor):
 *   FORMULARIO_CURRICULO_ATIVO=1   liga o envio (desligado até P-05 para dados reais)
 *   CURRICULOS_EMAIL               endereço da caixa de currículos
 *   CURRICULOS_EMAIL_SENHA_APP     senha de app do Gmail dessa conta
 */
export function formSendingConfigured(): boolean {
  return (
    process.env.FORMULARIO_CURRICULO_ATIVO === "1" &&
    Boolean(process.env.CURRICULOS_EMAIL) &&
    Boolean(process.env.CURRICULOS_EMAIL_SENHA_APP)
  );
}

type Mail = {
  subject: string;
  text: string;
  attachment: { filename: string; content: Buffer; contentType: string };
};

let transport: Transporter | null = null;

export async function sendFormEmail(mail: Mail): Promise<void> {
  const address = process.env.CURRICULOS_EMAIL!;
  transport ??= nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: address, pass: process.env.CURRICULOS_EMAIL_SENHA_APP! },
    // Nada de ler arquivos ou endereços do servidor a partir do conteúdo da mensagem.
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  await transport.sendMail({
    from: { name: "Formulário SuperRH", address },
    to: address,
    subject: mail.subject,
    text: mail.text,
    attachments: [mail.attachment],
  });
}
