import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { getSession } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Sem acesso" };

export default function NoAccessPage() {
  return (
    <Suspense fallback={<p className="text-ink-soft">Verificando o seu acesso…</p>}>
      <NoAccess />
    </Suspense>
  );
}

/** Usuário logado sem perfil ou com perfil desativado. O RLS já impede qualquer leitura. */
async function NoAccess() {
  const session = await getSession();

  if (session.status === "active") {
    return (
      <p>
        Seu acesso está ativo.{" "}
        <Link href="/painel" className="font-semibold underline underline-offset-4">
          Ir para o painel
        </Link>
        .
      </p>
    );
  }

  const message =
    session.status === "inactive"
      ? "Seu acesso foi desativado. Se acha que é um engano, procure o administrador da sua unidade."
      : "Sua conta ainda não tem um perfil de acesso. Procure o administrador que enviou o convite.";

  return (
    <div role="alert" className="max-w-2xl">
      <h1 className="font-display text-4xl leading-tight font-extrabold">Sem acesso ao painel</h1>
      <p className="mt-4 text-lg text-ink-soft">{message}</p>
    </div>
  );
}
