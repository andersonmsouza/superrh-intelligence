/**
 * Formulário de envio de currículo (D-68): validação e montagem do e-mail.
 *
 * O WhatsApp da rede só responde com o link da página; o candidato preenche e o
 * envio chega como e-mail à caixa de currículos, lida pelo n8n. O serviço
 * (backend/superrh/formulario.py) lê o bloco de dados abaixo: os dois arquivos
 * precisam usar o mesmo formato.
 */
import { cleanText, matchesSignature, phoneDigits, resumeMimeFromName, type ResumeMime } from "@/lib/candidates/rules";

export const FORM_BLOCK_START = "--- SuperRH: dados do formulário ---";
export const FORM_BLOCK_END = "--- fim dos dados do formulário ---";
export const FORM_SUBJECT_PREFIX = "[Formulário SuperRH]";

/** Versão do aviso de privacidade aceito. Provisório até P-05 (LGPD). */
export const PRIVACY_NOTICE_VERSION = "provisorio-1";

/**
 * Limite do arquivo no formulário: a Vercel aceita até 4,5 MB por envio.
 * Fotos maiores são reduzidas no navegador antes de enviar.
 */
export const FORM_MAX_FILE_BYTES = 4 * 1024 * 1024;
export const FORM_ACCEPT = ".pdf,.docx,.jpg,.jpeg,.png";

export const OTHER_REGION = "Outra localidade";

/** Regiões administrativas do DF, com os mesmos nomes da tabela regions. */
export const formRegions = [
  "26 de Setembro",
  "Água Quente",
  "Águas Claras",
  "Arapoanga",
  "Arniqueira",
  "Brazlândia",
  "Candangolândia",
  "Ceilândia",
  "Cruzeiro",
  "Fercal",
  "Gama",
  "Guará",
  "Itapoã",
  "Jardim Botânico",
  "Lago Norte",
  "Lago Sul",
  "Núcleo Bandeirante",
  "Paranoá",
  "Park Way",
  "Planaltina",
  "Plano Piloto",
  "Ponte Alta",
  "Recanto das Emas",
  "Riacho Fundo",
  "Riacho Fundo II",
  "Samambaia",
  "Santa Maria",
  "São Sebastião",
  "SCIA/Estrutural",
  "SIA",
  "Sobradinho",
  "Sobradinho II",
  "Sol Nascente/Pôr do Sol",
  "Sudoeste/Octogonal",
  "Taguatinga",
  "Varjão",
  "Vicente Pires",
] as const;

export type ResumeFormInput = {
  name: string;
  phone: string;
  region: string;
  consent: boolean;
};

export function readResumeForm(formData: FormData): ResumeFormInput {
  return {
    name: cleanText(formData.get("nome"), 200),
    phone: cleanText(formData.get("telefone"), 40),
    region: cleanText(formData.get("regiao"), 60),
    consent: formData.get("consentimento") === "sim",
  };
}

export function validateResumeForm(input: ResumeFormInput): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  if (input.name.length < 3 || input.name.length > 200 || !/\p{L}/u.test(input.name)) {
    errors.nome = ["Informe seu nome completo."];
  }
  const digits = phoneDigits(input.phone);
  if (digits.length < 10 || digits.length > 13) errors.telefone = ["Informe um telefone com DDD, por exemplo (61) 99999-0000."];
  if (input.region !== OTHER_REGION && !(formRegions as readonly string[]).includes(input.region)) {
    errors.regiao = ["Selecione a região na qual você mora."];
  }
  if (!input.consent) errors.consentimento = ["Para enviar, é preciso concordar com o uso dos seus dados."];
  return errors;
}

/** Confere o arquivo pelo conteúdo. Devolve o tipo ou a mensagem de erro. */
export function checkFormFile(
  filename: string,
  size: number,
  head: Uint8Array,
): { mime: ResumeMime } | { error: string } {
  const mime = resumeMimeFromName(filename);
  if (!mime) return { error: "Formato não aceito. Envie PDF, DOCX, JPG ou PNG." };
  if (size <= 0) return { error: "O arquivo está vazio." };
  if (size > FORM_MAX_FILE_BYTES) return { error: "O arquivo passa de 4 MB." };
  if (!matchesSignature(head, mime)) return { error: "O conteúdo do arquivo não corresponde ao formato. Envie outro arquivo." };
  return { mime };
}

/** Uma linha só, sem quebras: nada que o candidato digite altera o formato do bloco. */
function line(value: string): string {
  return value.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();
}

export function buildFormEmail(input: ResumeFormInput, sentAt: Date) {
  const name = line(input.name);
  const region = line(input.region);
  const subject = `${FORM_SUBJECT_PREFIX} ${name} — ${region}`.slice(0, 250);
  const text = [
    "Currículo enviado pelo formulário do site.",
    "",
    FORM_BLOCK_START,
    `Nome: ${name}`,
    `Telefone: ${line(input.phone)}`,
    `Região: ${region}`,
    `Consentimento: ${input.consent ? "sim" : "não"}`,
    `Aviso: ${PRIVACY_NOTICE_VERSION}`,
    `Enviado em: ${sentAt.toISOString()}`,
    FORM_BLOCK_END,
    "",
  ].join("\n");
  return { subject, text };
}

/** Nome do anexo sem caracteres que atrapalhem o e-mail ou o armazenamento. */
export function safeAttachmentName(filename: string, mime: ResumeMime): string {
  const extension = mime === "application/pdf" ? "pdf" : mime === "image/png" ? "png" : mime === "image/jpeg" ? "jpg" : "docx";
  const base = filename
    .replace(/\.[^.]*$/, "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9 _-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return `${base || "curriculo"}.${extension}`;
}
