import type { Metadata } from "next";
import Link from "next/link";

import { Wordmark } from "@/components/wordmark";

export const metadata: Metadata = { title: "Página não encontrada" };

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-5 px-4 py-16">
      <Link href="/" aria-label="SuperRH Intelligence: página inicial">
        <Wordmark />
      </Link>
      <p className="text-sm font-semibold text-ink-soft">Erro 404</p>
      <h1 className="font-display text-5xl leading-tight font-extrabold">Página não encontrada.</h1>
      <p className="text-ink-soft">O endereço pode ter mudado ou não existe.</p>
      <div>
        <Link
          href="/"
          className="inline-flex rounded-md bg-tag px-4 py-2.5 text-sm font-bold text-tag-ink hover:brightness-95"
        >
          Ir para o início
        </Link>
      </div>
    </main>
  );
}
