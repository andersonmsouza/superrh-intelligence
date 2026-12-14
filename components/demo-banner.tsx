import { repositoryUrl } from "@/lib/demo/mode";

/** Aviso fixo da demonstração pública (D-65, D-66). */
export function DemoBanner() {
  return (
    <div role="note" aria-label="Aviso de demonstração" className="border-b border-tag-ink/20 bg-tag px-4 py-2 text-center text-sm text-tag-ink print:hidden">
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
