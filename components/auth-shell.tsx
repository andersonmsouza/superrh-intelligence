import Link from "next/link";
import type { ReactNode } from "react";

import { Wordmark } from "@/components/wordmark";
import { isDemo } from "@/lib/demo/mode";
import { site } from "@/lib/site";

/** Moldura das telas de acesso (entrar, recuperar e definir senha). */
export function AuthShell({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link href="/" aria-label={`${site.name}: página inicial`}>
            <Wordmark />
          </Link>
          <p className="text-sm text-ink-soft">{isDemo ? "Demonstração com dados fictícios" : `Uso interno da ${site.organization}`}</p>
        </div>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 py-12 sm:py-20">
        <div className="w-full max-w-md">
          <div aria-hidden="true" className="mb-6 h-2 w-24 rounded-sm bg-tag" />
          <h1 className="font-display text-4xl leading-tight font-extrabold sm:text-5xl">{title}</h1>
          {intro ? <div className="mt-3 text-ink-soft">{intro}</div> : null}
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </>
  );
}
