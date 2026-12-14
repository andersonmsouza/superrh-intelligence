"use client";

import Link from "next/link";

/** Erro inesperado dentro do painel. Não mostra detalhes técnicos ao usuário. */
export default function PanelError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div role="alert" className="flex max-w-xl flex-col gap-4">
      <h1 className="font-display text-4xl leading-tight font-extrabold">Algo deu errado.</h1>
      <p className="text-ink-soft">
        Não foi possível carregar esta parte do painel. Tente de novo; se o problema continuar, avise o administrador.
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className="rounded-md bg-tag px-4 py-2.5 text-sm font-bold text-tag-ink hover:brightness-95"
        >
          Tentar de novo
        </button>
        <Link href="/painel" className="rounded-md border border-line px-4 py-2.5 text-sm font-bold hover:bg-line/40">
          Voltar ao início
        </Link>
      </div>
    </div>
  );
}
