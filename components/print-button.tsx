"use client";

import { Button } from "@/components/form";

/** Abre a janela de impressão do navegador (onde também dá para salvar em PDF). */
export function PrintButton({ label = "Imprimir ou salvar em PDF" }: { label?: string }) {
  return (
    <Button type="button" variant="secondary" onClick={() => window.print()} className="print:hidden">
      {label}
    </Button>
  );
}
