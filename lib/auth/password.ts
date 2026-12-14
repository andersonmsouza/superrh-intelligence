/**
 * Regras de senha, iguais às configuradas no Supabase Auth (supabase/config.jsonc):
 * mínimo de 10 caracteres, com letra minúscula, letra maiúscula e número.
 * O Supabase valida de novo no servidor; aqui é só para mensagens claras.
 */
export const PASSWORD_MIN_LENGTH = 10;

export const passwordRules = [
  { test: (p: string) => p.length >= PASSWORD_MIN_LENGTH, label: `Pelo menos ${PASSWORD_MIN_LENGTH} caracteres` },
  { test: (p: string) => /[a-z]/.test(p), label: "Uma letra minúscula" },
  { test: (p: string) => /[A-Z]/.test(p), label: "Uma letra maiúscula" },
  { test: (p: string) => /[0-9]/.test(p), label: "Um número" },
] as const;

/** Lista das regras que a senha ainda não cumpre (vazia quando está válida). */
export function unmetPasswordRules(password: string): string[] {
  return passwordRules.filter((rule) => !rule.test(password)).map((rule) => rule.label);
}
