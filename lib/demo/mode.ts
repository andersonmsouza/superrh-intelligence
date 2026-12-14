/**
 * Modo demonstração (D-65): ligado só no site da demonstração pública, com
 * NEXT_PUBLIC_SUPERRH_DEMO=1. Não é segredo e não é proteção: os bloqueios
 * valem no banco (migration modo_demonstracao), que só aceita o modo quando
 * também está marcado lá. Aqui ele só ajusta textos e telas.
 */
export const isDemo = process.env.NEXT_PUBLIC_SUPERRH_DEMO === "1";

/** Endereço do código-fonte, mostrado na demonstração (opcional). */
export const repositoryUrl = process.env.NEXT_PUBLIC_REPOSITORY_URL || null;

/** Mensagem devolvida pelas ações desativadas na demonstração. */
export function demoBlocked(what: string) {
  return {
    status: "error" as const,
    message: `Na demonstração, ${what} Todos os dados aqui são fictícios e voltam ao estado original todos os dias.`,
  };
}
