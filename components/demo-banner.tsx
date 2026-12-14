"use client";

import { useEffect, useRef } from "react";

import { repositoryUrl } from "@/lib/demo/mode";

/**
 * Aviso fixo da demonstração pública (D-65, D-66). Publica a própria altura em
 * --aviso-demo para o painel descontá-la: sem isso, aviso + painel (que ocupa a
 * tela inteira) passam da altura da janela e a página rola junto com o menu lateral.
 */
export function DemoBanner() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const root = document.documentElement;
    const update = () => root.style.setProperty("--aviso-demo", `${element.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--aviso-demo");
    };
  }, []);

  return (
    <div
      ref={ref}
      role="note"
      aria-label="Aviso de demonstração"
      className="border-b border-tag-ink/20 bg-tag px-4 py-2 text-center text-sm text-tag-ink lg:sticky lg:top-0 lg:z-40 print:hidden"
    >
      <strong>Demonstração de um projeto real</strong>, construído do zero para uma rede de supermercados do DF. Todos os
      dados são fictícios e voltam ao estado original todos os dias.
      {repositoryUrl ? (
        <>
          {" "}
          <a href={repositoryUrl} className="font-semibold underline underline-offset-4" target="_blank" rel="noreferrer">
            Ver o código
          </a>
        </>
      ) : null}
    </div>
  );
}
