/**
 * SuperRH — transforma um e-mail lido pelo n8n (Email Trigger IMAP, formato "resolved")
 * no corpo que o serviço de processamento espera em POST /recebimentos/json (Fase 8, D-51).
 * O n8n só recebe e repassa: quem confere arquivos, guarda e registra é o serviço.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- usada pelo nó Code do n8n
function montarEnvio(email, anexos) {
  const de = email.from;
  const remetente =
    typeof de === "string" ? de : (de?.text ?? de?.value?.[0]?.address ?? null);
  const idBruto =
    email.messageId ?? email.metadata?.["message-id"] ?? email.headers?.["message-id"] ?? null;
  const data = email.date ? new Date(email.date) : null;
  const recebidoEm = data && !Number.isNaN(data.getTime()) ? data.toISOString() : null;
  // Sem Message-ID (raro): um identificador estável com remetente, assunto e data.
  const idExterno = idBruto
    ? String(idBruto).trim()
    : `sem-id:${remetente ?? ""}|${email.subject ?? ""}|${recebidoEm ?? ""}`;
  return {
    canal: "email",
    id_externo: idExterno.slice(0, 500),
    remetente: remetente ? String(remetente).slice(0, 320) : null,
    assunto: email.subject ? String(email.subject).slice(0, 300) : null,
    recebido_em: recebidoEm,
    // Corpo em texto: o serviço procura nele os dados do formulário de envio (D-68).
    texto: typeof email.text === "string" ? email.text.slice(0, 20000) : null,
    anexos,
  };
}
