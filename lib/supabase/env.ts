/**
 * Variáveis públicas do Supabase.
 *
 * Só a URL do projeto e a chave publishable, que vão para o navegador e funcionam
 * apenas sob RLS. A chave secreta nunca é lida aqui (D-24).
 *
 * As referências a `process.env.NEXT_PUBLIC_*` precisam ser literais para o
 * Next.js substituí-las no código do navegador.
 */
export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new Error(
      "Supabase não configurado: defina NEXT_PUBLIC_SUPABASE_URL e " +
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY em .env.local (veja .env.example).",
    );
  }

  if (publishableKey.startsWith("sb_secret_")) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY contém uma chave secreta. " +
        "Use a chave publishable (sb_publishable_...).",
    );
  }

  return { url, publishableKey };
}
