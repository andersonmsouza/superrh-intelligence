import "server-only";

import { createClient } from "@supabase/supabase-js";

import type { Database } from "./database.types";
import { getSupabaseEnv } from "./env";

/**
 * Cliente ADMINISTRATIVO do Supabase (chave secreta). Ignora o RLS.
 *
 * Uso permitido (D-24): somente em `app/painel/usuarios/actions.ts`, para
 *   - criar a conta no Auth ao convidar (o perfil é gravado com a sessão de quem
 *     convida, sob RLS);
 *   - bloquear ou desbloquear a conta no Auth ao desativar ou reativar;
 *   - apagar a conta recém-criada se a gravação do perfil falhar.
 * E, só na demonstração pública (D-67), em `lib/demo/restore.ts`: restauração
 * diária e entrada sem senha nas contas fictícias.
 * Nunca usar para ler ou servir dados a usuários. O ESLint impede a importação
 * deste arquivo em qualquer outro lugar.
 */
export function createAdminClient() {
  const { url } = getSupabaseEnv();
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!secretKey) {
    throw new Error(
      "SUPABASE_SECRET_KEY não configurada em .env.local. Ela é necessária só para convites e desativação de usuários.",
    );
  }
  if (!secretKey.startsWith("sb_secret_")) {
    throw new Error("SUPABASE_SECRET_KEY deve ser uma chave secreta (sb_secret_...).");
  }

  return createClient<Database>(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
