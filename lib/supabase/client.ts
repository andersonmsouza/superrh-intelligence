import { createBrowserClient } from "@supabase/ssr";

import type { Database } from "./database.types";
import { getSupabaseEnv } from "./env";

/**
 * Cliente do Supabase para Client Components (navegador).
 *
 * Usa a sessão do usuário guardada em cookies. Tudo o que ele lê ou grava passa
 * pelas políticas RLS do banco (D-04): a interface nunca é mecanismo de segurança.
 */
export function createClient() {
  const { url, publishableKey } = getSupabaseEnv();
  return createBrowserClient<Database>(url, publishableKey);
}
