import Link from "next/link";
import { Suspense } from "react";

import { MobileMenu } from "@/components/panel/mobile-menu";
import { Wordmark } from "@/components/wordmark";

import { AccountNav, AccountNavSkeleton } from "./account-nav";

/**
 * Moldura do painel: menu lateral nas telas grandes e menu recolhível nas pequenas.
 * A moldura é estática; o menu (que depende do perfil) chega por streaming.
 * --aviso-demo: altura do aviso da demonstração (components/demo-banner.tsx); 0 fora dela.
 */
export default function PanelLayout({ children }: LayoutProps<"/painel">) {
  return (
    <div className="flex min-h-[calc(100dvh-var(--aviso-demo,0px))] flex-1 flex-col lg:flex-row">
      <a
        href="#conteudo"
        className="sr-only z-30 rounded-md bg-tag px-3 py-2 font-semibold text-tag-ink focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Pular para o conteúdo
      </a>

      <aside className="hidden w-64 print:hidden shrink-0 border-r border-line bg-sunken lg:block">
        <div className="sticky top-[var(--aviso-demo,0px)] flex h-[calc(100dvh-var(--aviso-demo,0px))] flex-col gap-8 px-4 py-5">
          <Link href="/painel" aria-label="Início do painel" className="px-2">
            <Wordmark />
          </Link>
          <div className="flex-1">
            <Suspense fallback={<AccountNavSkeleton />}>
              <AccountNav />
            </Suspense>
          </div>
        </div>
      </aside>

      <header className="relative flex print:hidden items-center justify-between gap-3 border-b border-line bg-sunken px-4 py-3 lg:hidden">
        <Link href="/painel" aria-label="Início do painel">
          <Wordmark />
        </Link>
        <MobileMenu>
          <Suspense fallback={<AccountNavSkeleton />}>
            <AccountNav />
          </Suspense>
        </MobileMenu>
      </header>

      <main id="conteudo" className="w-full min-w-0 flex-1 px-4 py-8 sm:px-8 lg:py-10 print:p-0">
        <div className="mx-auto w-full max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
