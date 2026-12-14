import "server-only";

import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";

import type { Database } from "./database.types";
import { getSupabaseEnv } from "./env";

/**
 * Cliente do Supabase para Server Components, Server Functions e Route Handlers.
 *
 * Age em nome do usuário logado (cookies da requisição), sempre sob RLS (D-04).
 * Crie um cliente novo a cada requisição; nunca o guarde em variável global.
 *
 * Para identificar o usuário no servidor, use `supabase.auth.getClaims()`, que
 * valida o token. Nunca confie em `getSession()` lido de cookies.
 */
export async function createClient() {
  const { url, publishableKey } = getSupabaseEnv();
  const cookieStore = await cookies();
  // O supabase-js lê o relógio (Date.now) para validar a expiração do token.
  // Com Partial Prefetching, cookies() resolve também no prerender de prefetch,
  // e ler o relógio ali é erro. io() adia o resto para a requisição real; em
  // requisições, Server Actions e Route Handlers resolve na hora.
  await io();

  return createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components não podem gravar cookies. A sessão é renovada
          // pelo proxy (proxy.ts) antes de a página ser renderizada.
        }
      },
    },
  });
}
