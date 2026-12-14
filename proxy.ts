import type { NextRequest } from "next/server";

import { redirectWithSession, updateSession } from "@/lib/supabase/proxy";

/** Rotas que exigem login. */
const protectedPrefixes = ["/painel", "/definir-senha"];
/** Rotas só para quem não está logado. */
const guestOnly = ["/entrar", "/recuperar-senha"];

function matches(pathname: string, prefixes: string[]) {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export async function proxy(request: NextRequest) {
  const { response, userId } = await updateSession(request);
  const { pathname } = request.nextUrl;

  if (!userId && matches(pathname, protectedPrefixes)) {
    return redirectWithSession(request, response, "/entrar");
  }
  if (userId && matches(pathname, guestOnly)) {
    return redirectWithSession(request, response, "/painel");
  }
  return response;
}

export const config = {
  matcher: [
    // Tudo, exceto arquivos estáticos, otimização de imagens e ícones.
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
