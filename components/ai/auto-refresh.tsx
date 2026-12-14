"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Enquanto houver pedido na fila da IA, recarrega os dados da página a cada
 * 5 segundos (por até 10 minutos), sem recarregar a página inteira.
 */
export function AutoRefresh({ active, seconds = 5 }: { active: boolean; seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const started = Date.now();
    const timer = window.setInterval(() => {
      if (Date.now() - started > 10 * 60 * 1000) window.clearInterval(timer);
      else router.refresh();
    }, seconds * 1000);
    return () => window.clearInterval(timer);
  }, [active, seconds, router]);
  return null;
}
