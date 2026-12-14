# Checklist de inconsistências — Fase 10 (Parte A)

> Revisão de 2026-12-14 no `superrh-dev`, só com dados fictícios.
> **Automático** = conferido por um teste que roda em todo `npm run test:e2e` / `npm run test:db`.
> **Manual** = roteiro para o responsável conferir com os usuários fictícios (senhas em `.env.demo.local`).

## 1. Inconsistências encontradas

| # | O que acontecia | Situação |
|---|---|---|
| I-1 | O banco aceitava mover uma candidatura para uma **etapa desativada**. A tela não oferecia a opção, mas uma chamada direta à função conseguia. | **Corrigido.** Migration `…_etapa_desativada_nao_recebe.sql` e teste pgTAP. Quem já está numa etapa desativada continua lá e pode sair dela. |
| I-2 | Ao **editar uma entrevista cujo entrevistador foi desativado**, o formulário trocava o entrevistador por "Não informado" sem avisar, ou então o banco recusava a alteração. | **Corrigido.** O entrevistador atual continua na lista, marcado como "(inativo)". O banco só confere a equipe quando o entrevistador é escolhido ou trocado. Migration `…_entrevistador_desativado.sql` e 3 testes pgTAP. |
| I-3 | Um envio de currículo com dados malformados causava erro interno, em vez de uma recusa. Isso só acontece com quem chama o servidor sem passar pela tela. | **Corrigido.** A ação confere o formato antes de usar os dados. |
| I-4 | O site não enviava **cabeçalhos de segurança**, como a proibição de abrir o painel dentro de outro site. | **Corrigido.** `next.config.ts` envia CSP (`frame-ancestors`, `form-action`, `base-uri`, `object-src`), `X-Frame-Options`, `nosniff`, `Referrer-Policy` e `Permissions-Policy`, e deixou de enviar `X-Powered-By`. Há teste automático. |
| I-5 | O `README.md` ainda dizia "Fase 1 de 10". | **Corrigido.** |

## 2. Pontos de regra decididos pelo responsável (2026-12-14: "vamos seguir suas sugestões")

| # | Situação | Efeito hoje | Opções |
|---|---|---|---|
| R-1 | O admin geral **retira um candidato de uma unidade** enquanto ele tem candidatura em andamento nela. | O RH da unidade continua vendo a candidatura no funil, mas aparece só "Candidato", sem nome nem ficha. | (a) o candidato continua visível para a unidade enquanto tiver candidatura em andamento; (b) bloquear a retirada enquanto houver candidatura em andamento; (c) manter como está. Recomendação: **(a)**. O processo seletivo não fica sem nome, e o candidato sai da unidade quando o processo termina. **Decidido: (a), D-63. Implementado e testado.** |
| R-2 | **Vaga encerrada com candidaturas ainda "em andamento"** (por exemplo, em Triagem). | Essas candidaturas continuam contando como "agora em Triagem" nos indicadores. | (a) ao encerrar, pedir que se decida o destino de cada candidatura; (b) separar nos indicadores o que pertence a vagas encerradas; (c) manter como está. Recomendação: **(b)**, mais simples e sem trabalho extra para o RH. **Decidido: (b), D-64. Implementado e testado.** |
| R-3 | **Entrevista "marcada" numa vaga que foi encerrada.** | Fica "marcada" para sempre (a vaga encerrada congela as entrevistas) e conta nos indicadores. | Mesma escolha de R-2. **Decidido: D-64. Implementado e testado.** |

## 3. Acessos por perfil (automático: `tests/e2e/acessos.spec.ts`)

| Tela ou ação | Admin geral | Responsável (U01) | RH (U01) | Sem login | Usuário desativado |
|---|---|---|---|---|---|
| Recebimentos, Regiões, Unidades, Cargos | abre | volta ao painel | volta ao painel | vai ao login | não entra |
| Usuários, Etapas | abre | abre (só a própria unidade) | volta ao painel | vai ao login | não entra |
| Equipe de outra unidade em Usuários | vê | **não vê** | — | — | — |
| Vaga, edição, relatório e candidatura de outra unidade (pelo endereço) | abre | — | "Página não encontrada", sem nenhum dado | vai ao login | — |
| Ficha e relatório de candidato não disponível à unidade | abre | — | "Página não encontrada" | vai ao login | — |
| Arquivo de currículo de candidato não disponível | abre | — | 404, sem link assinado | vai ao login | — |
| Arquivo da caixa de entrada (Recebimentos) | abre | 403 | 403 | vai ao login | — |
| Indicadores com `?unidade=01` | consolidado ou unidade escolhida | parâmetro ignorado: só a própria | parâmetro ignorado: só a própria | vai ao login | — |
| CSV dos indicadores | só números | só números da própria unidade | idem | vai ao login | — |

> Observação: a página "não encontrada" do painel responde com status 200 quando o envio já começou (comportamento do Next.js com carregamento progressivo). A página é marcada para não ser indexada e não leva nenhum dado protegido. O teste confere justamente o conteúdo.

## 4. Banco de dados (automático: `npm run test:db`, 212 testes, e consulta de auditoria)

- [x] As 20 tabelas do esquema público têm RLS ativo.
- [x] O papel sem login (`anon`) não tem nenhum privilégio em tabelas nem pode executar nenhuma função pública.
- [x] As 44 funções (`public` e `private`) fixam o `search_path`.
- [x] As 52 chaves estrangeiras têm índice.
- [x] `supabase db lint` sem erros nos esquemas `public` e `private`.
- [x] Isolamento entre unidades, convites, banco de talentos, vagas, IA, recebimento e recrutamento: pgTAP por fase.

## 5. Segredos e dependências

- [x] Nenhum segredo (chaves `sb_secret_`, chaves do Google, JWT, chaves privadas) em **todo o histórico** do git.
- [x] Nenhum e-mail pessoal nos arquivos versionados.
- [x] `.env*` ignorados pelo git (só os `.env.example` são versionados).
- [x] A chave secreta do Supabase só é usada no servidor, no fluxo de convite e desativação (`lib/supabase/admin.ts`).
- [x] `npm audit` (dependências de produção): 0 vulnerabilidades.
- [ ] Auditoria das dependências Python (`pip-audit`): não executada, porque exigiria baixar uma ferramenta nova. Recomendado antes da produção.

## 6. Desempenho e celular (automático)

- [x] Telas principais do admin geral, com build de produção e banco em São Paulo: entre **0,36 s e 0,46 s** até a página completa (`tests/e2e/desempenho.spec.ts`; o teste falha acima de 5 s).
- [x] Nenhuma tela rola na horizontal no celular, inclusive Indicadores, Etapas e os relatórios (`tests/e2e/celular.spec.ts`).

## 7. Roteiro manual para o responsável

Use `npm run dev` e os usuários fictícios. Marque cada item:

**Admin geral (`GERAL`)**
- [ ] Indicadores: alternar entre consolidado e unidade 01; período "Tudo"; imprimir; baixar o CSV e abrir no Excel.
- [ ] Vagas → Etapas: renomear uma etapa padrão e depois voltar ao nome original.
- [ ] Recebimentos: abrir um arquivo recebido.

**Responsável (`RESP_01`)**
- [ ] Criar uma etapa extra e usá-la numa candidatura; depois desativá-la e confirmar que ela some do "Mover para…".
- [ ] Usuários: ver apenas a equipe da unidade 01.

**RH (`RH_01A`)**
- [ ] Mover um candidato até "Contratado"; registrar entrevista e avaliação; conferir a linha do tempo.
- [ ] Reprovar sem motivo: o sistema deve pedir o motivo.
- [ ] Imprimir o relatório da vaga e o relatório do candidato.

**RH de outra unidade (`RH_04A`)**
- [ ] Copiar o endereço de uma vaga da unidade 01 (aberto como `RH_01A`) e colar: deve aparecer "Página não encontrada".

**Usuário desativado (`RH_02X`)**
- [ ] Tentar entrar: o painel não abre.
