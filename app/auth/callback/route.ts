import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";

/** Destinos aceitos depois do login por link. Evita redirecionamento aberto. */
const allowedNext = new Set(["/definir-senha", "/painel"]);

/**
 * Retorno dos links enviados por e-mail no fluxo PKCE (redefinição de senha).
 * Troca o código pela sessão, gravada em cookies, e segue para o destino.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/painel";
  const destination = allowedNext.has(next) ? next : "/painel";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(destination, request.url));
    }
  }

  return NextResponse.redirect(new URL("/auth/link-invalido", request.url));
}
