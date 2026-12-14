/**
 * Configuração institucional do SuperRH Intelligence.
 *
 * As unidades abaixo servem só à página inicial. A fonte de verdade das unidades
 * é o banco de dados. Na demonstração pública, o cliente não é identificado (D-66).
 */
import { demoUnitNames } from "./demo/dataset";
import { isDemo } from "./demo/mode";

const organization = isDemo ? "uma rede de supermercados do DF" : "rede cliente";

export const site = {
  name: "SuperRH Intelligence",
  shortName: "SuperRH",
  organization,
  description: `Plataforma de recrutamento com IA ${isDemo ? "para uma rede de supermercados do DF" : "da rede cliente"}: banco de talentos, vagas por unidade e análise de currículos com apoio de inteligência artificial.`,
} as const;

/** Estrutura da rede (PROJECT_CONTEXT.md §2). Mesmos nomes da tabela `units`. */
export const units = (
  [
    { code: "01", name: "Samambaia I" },
    { code: "02", name: "Samambaia II" },
    { code: "03", name: "Samambaia III" },
    { code: "04", name: "Ceilândia I" },
    { code: "05", name: "Ceilândia II" },
    { code: "06", name: "Recanto das Emas" },
  ] as const
).map((unit) => ({ code: unit.code, name: isDemo ? demoUnitNames[unit.code] : unit.name }));

/** Andamento do roadmap exibido nas páginas. Atualizar ao iniciar cada fase. */
export const roadmap = {
  currentPhase: 10,
  totalPhases: 10,
  currentPhaseName: "Testes finais e publicação",
} as const;

/**
 * URL pública da aplicação, usada em metadados com endereço absoluto.
 * Ordem: variável explícita → domínio de produção da Vercel → ambiente local.
 */
export function getSiteUrl(): URL {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return new URL(explicit);

  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return new URL(`https://${vercel}`);

  return new URL("http://localhost:3000");
}
