import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import type { Database } from "./database.types";
import { getSupabaseEnv } from "./env";

/**
 * Renova a sessão do Supabase a cada requisição e devolve os cookies atualizados,
 * junto com o id do usuário (validado por `getClaims()`), ou null se não houver login.
 *
 * O proxy só redireciona quem não está logado. Papel, unidade e perfil ativo são
 * verificados nas páginas e Server Actions (lib/auth/dal.ts) e, sobretudo, no
 * banco (RLS).
 */
export async function updateSession(request: NextRequest) {
  const { url, publishableKey } = getSupabaseEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        // Respostas que gravam cookies de sessão não podem ficar em cache
        // compartilhado: o token de um usuário seria servido a outro.
        for (const [key, value] of Object.entries(headers ?? {})) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // Não colocar código entre a criação do cliente e esta chamada.
  // getClaims() valida o token e dispara a renovação quando necessário.
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub ?? null;

  return { response, userId };
}

/** Redireciona preservando os cookies e cabeçalhos gravados pela renovação da sessão. */
export function redirectWithSession(request: NextRequest, response: NextResponse, pathname: string) {
  const target = request.nextUrl.clone();
  target.pathname = pathname;
  target.search = "";
  const redirect = NextResponse.redirect(target);
  for (const cookie of response.cookies.getAll()) {
    redirect.cookies.set(cookie);
  }
  for (const key of ["cache-control", "expires", "pragma"]) {
    const value = response.headers.get(key);
    if (value) redirect.headers.set(key, value);
  }
  return redirect;
}
