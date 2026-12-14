"use client";

import { createBrowserClient } from "@supabase/ssr";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import type { Database } from "@/lib/supabase/database.types";
import { getSupabaseEnv } from "@/lib/supabase/env";

type Status = "checking" | "invalid";

/**
 * Convites criados pelo servidor chegam com os tokens no fragmento da URL
 * (#access_token=...), que nunca é enviado ao servidor. O cliente padrão (PKCE)
 * recusa esse formato, então lemos o fragmento aqui, validamos a sessão no
 * Supabase com setSession (que confere o token) e apagamos o fragmento da URL.
 */
export function AcceptInvite() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("checking");

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    window.history.replaceState(window.history.state, "", window.location.pathname);

    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");
    if (!accessToken || !refreshToken || params.get("error")) {
      // Atualização de estado após ler a URL, que só existe no navegador.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStatus("invalid");
      return;
    }

    const { url, publishableKey } = getSupabaseEnv();
    const supabase = createBrowserClient<Database>(url, publishableKey, {
      auth: { detectSessionInUrl: false },
    });

    supabase.auth
      .setSession({ access_token: accessToken, refresh_token: refreshToken })
      .then(({ error }) => {
        if (error) setStatus("invalid");
        else router.replace("/definir-senha");
      });
  }, [router]);

  if (status === "checking") {
    return (
      <p role="status" className="text-ink-soft">
        Confirmando…
      </p>
    );
  }

  return (
    <div role="alert" className="flex flex-col gap-3 text-sm">
      <p className="font-semibold">Este convite é inválido ou já venceu.</p>
      <p>Peça ao administrador que envie um novo convite.</p>
      <Link href="/entrar" className="font-semibold underline underline-offset-4">
        Ir para entrar
      </Link>
    </div>
  );
}
