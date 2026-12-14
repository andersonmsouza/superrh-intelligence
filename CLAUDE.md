# SuperRH Intelligence

Plataforma real de recrutamento com IA para uma rede de supermercados do DF (cliente não identificado nesta cópia pública). Também fará parte do portfólio do responsável.

## Antes de qualquer trabalho

1. Ler `PROJECT_CONTEXT.md`: fonte única de verdade, com decisões `D-xx` e pendências `P-xx`.
2. Ler `TASKS.md`: estado das fases e **próxima atividade autorizada**.
3. Ler a entrada mais recente de `DEVELOPMENT_LOG.md`.

O prompt mestre original está em `SUPER RH INTELLIGENCE.md`. Não editar esse arquivo.

## Regras inegociáveis

- **Uma fase por vez.** Só executar o que `TASKS.md` marca como autorizado. Avançar de fase exige aprovação **expressa** do responsável; silêncio ou recomendação própria não contam.
- Não antecipar funcionalidades de fases futuras nem alterar decisões aprovadas sem propor, explicar os impactos e aguardar autorização.
- Não resolver uma pendência `P-xx` por conta própria: apresentar as opções e perguntar.
- Isolamento entre unidades no **banco (RLS) e no backend**. A interface nunca é mecanismo de segurança. A chave de serviço do Supabase nunca serve dados a usuários e nunca vai para o navegador; no Next.js, só no servidor e só no fluxo de convites (D-24).
- **Sem dados reais de candidatos** até P-05 (LGPD) ser decidido. Dados de teste só em desenvolvimento e sempre identificados como fictícios.
- Nunca afirmar que testes passaram sem executá-los. Nunca registrar como concluído o que não foi implementado e validado.
- Ao final de cada implementação: atualizar `DEVELOPMENT_LOG.md` e `TASKS.md` (e `PROJECT_CONTEXT.md`, se alguma decisão mudar), informando os caminhos dos arquivos alterados.
- Idioma do produto, da documentação e da comunicação: português do Brasil.

## Next.js

@AGENTS.md
