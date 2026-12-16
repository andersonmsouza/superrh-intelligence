# SuperRH Intelligence — Tarefas

> Estados: **Pendente** · **Em andamento** · **Concluído** · **Bloqueado**
> Referências: decisões `D-xx` e pendências `P-xx` em `PROJECT_CONTEXT.md` §14.
> Última atualização: 2026-12-14 (Fase 9).

## Próxima atividade autorizada

**Fase 8 — Automações e integrações: em andamento.** Autorizada em 2026-12-13 ("aprovo a fase 7 com a ressalva, vamos para a fase 8"); plano e recomendações aceitos no mesmo dia ("aceito as recomendações, vamos seguir"): D-51 a D-54. Até P-05, só dados fictícios.

Recebimento automático funcionando de ponta a ponta: em 2026-12-14, um e-mail real enviado à conta Gmail de teste (D-52) com um currículo fictício passou pelo n8n local (D-51), foi registrado, guardado e entrou na fila da IA. Falta só a leitura pela IA real (ressalva da Fase 7: chave do Gemini). WhatsApp (8.2) segue bloqueado por P-07 e o teste com dados reais (8.16) por P-05. **Fase 8 aprovada em 2026-12-14** ("proxima fase"), com a ressalva da IA real e 8.2/8.16 bloqueados por P-07/P-05.

**Fase 9 — Recrutamento e relatórios: aprovada em 2026-12-14** (o responsável testou com os usuários fictícios e respondeu "podemos ir para fase 10"). **Fase 10 — Testes finais e publicação: autorizada em 2026-12-14.** Parte A (checklist de inconsistências, testes finais, revisão de segurança, correções e manual de operação) **concluída em 2026-12-14, aguardando a conferência do responsável**; os pontos de regra R-1 a R-3 foram decididos (D-63 e D-64) e implementados. A Parte B (publicação da demonstração, propostas D-59 a D-62) começa só depois que a Parte A estiver concluída e conferida; o passo a passo será combinado com o responsável, que já tem conta na Vercel. Plano e recomendações aceitos ("aceito"): D-55 a D-58; P-10 resolvida por D-57. Exportação de dados pessoais segue bloqueada por P-05 (D-58).

Fase 7 aprovada em 2026-12-13 **com ressalva**: o teste com a IA real (tarefas 7.6 e 7.19) fica para depois, quando o responsável criar a chave do Gemini e a colocar em `backend/.env`. Testes na aprovação: unitários 40/40, Playwright 36/36, pgTAP 132/132, integração 17/17, serviço 33/33 + 1.

Fase 6 aprovada em 2026-12-13, depois do ajuste do histórico da vaga (testes: unitários 32/32, Playwright 30/30, pgTAP 109/109, integração 17/17).

Fase 5 aprovada em 2026-12-13 ("Testei e gostei do que vi, vamos para a fase 6"). Antes, o responsável revisou o plano da Fase 6 e aceitou as quatro recomendações (D-43 a D-46).

Fase 4 aprovada em 2026-12-12 ("aparentemente tudo ok"; ajuste pedido: confirmação em verde). Fase 5 autorizada no mesmo dia ("autorizo Fase 5, posteriormente ajustaremos possíveis inconsistências"), aceitando as recomendações para P-01, P-02, P-04 e P-06 (D-39 a D-42).

Fase 3 aprovada em 2026-12-12 (início da Fase 4 autorizado), com uma ressalva: o link do convite recebido por e-mail (3.10) será testado quando houver SMTP próprio (P-11).

Fase 1 concluída e aprovada em 2026-12-12.

---

## Planejamento (concluído)

| # | Tarefa | Estado |
|---|---|---|
| 0.1 | Inspecionar o ambiente e o projeto existente | Concluído |
| 0.2 | Validar o prompt mestre e levantar lacunas | Concluído |
| 0.3 | Registrar decisões (D-xx) e pendências (P-xx) | Concluído |
| 0.4 | Criar `PROJECT_CONTEXT.md`, `DEVELOPMENT_LOG.md`, `TASKS.md` e `CLAUDE.md` | Concluído |
| 0.5 | Buscar skills úteis ao projeto (`find-skills`) | Concluído |
| 0.6 | Instalar as skills aprovadas para as Fases 1 a 3 | Concluído |
| 0.7 | Instalar skills das fases futuras: `fastapi/fastapi@fastapi` (Fase 7), `n8n-io/skills` (Fase 8), `supabase/supabase@vitest` (após P-09), `addyosmani/web-quality-skills@accessibility` (Fase 4) | Pendente |

---

## Fase 1 — Fundação do projeto

**Estado:** Concluído (aprovada pelo responsável em 2026-12-12) · **Depende de:** aprovação do planejamento (concedida em 2026-12-12) · **Observação:** parte da base Next.js existente (D-02). Sem banco de dados e sem autenticação.

| # | Tarefa | Estado |
|---|---|---|
| 1.1 | Inspecionar o ambiente de desenvolvimento | Concluído |
| 1.2 | ~~Inicializar o projeto Next.js~~ → verificar e ajustar a base existente (D-02) | Concluído |
| 1.3 | Confirmar TypeScript strict | Concluído |
| 1.4 | Confirmar React e Tailwind CSS | Concluído |
| 1.5 | Configurar ESLint | Concluído (configuração do Next mantida; executa sem avisos) |
| 1.6 | Organizar diretórios (`components/`, `lib/`; `backend/` e `supabase/` reservados) | Concluído |
| 1.7 | Confirmar alias de importação (`@/*`) | Concluído |
| 1.8 | Criar layout raiz (idioma pt-BR) | Concluído |
| 1.9 | Criar metadados | Concluído |
| 1.10 | Criar identidade visual inicial (provisória) | Concluído |
| 1.11 | Criar página institucional provisória | Concluído (visual verificado no desktop; celular pendente de verificação visual) |
| 1.12 | Configurar variáveis de ambiente e `.env.example` (sem segredos) | Concluído |
| 1.13 | Ajustar `.gitignore` (permitir `.env.example`) | Concluído |
| 1.14 | Preparar o projeto para Git | Concluído (`.gitignore`, `.gitattributes`, branch `fase-1/fundacao` e commit inicial) |
| 1.15 | Preparar compatibilidade com Vercel | Concluído (sem implantação; implantação é Fase 10) |
| 1.16 | Revisar a documentação permanente | Concluído |
| 1.17 | Executar verificações de qualidade (lint, typecheck) | Concluído |
| 1.18 | Validar o build de produção | Concluído |

---

## Fase 2 — Banco de dados e segurança

**Estado:** Concluído (aprovada pelo responsável em 2026-12-12) · **Depende de:** Fase 1

| # | Tarefa | Estado |
|---|---|---|
| 2.1 | Criar o projeto Supabase `superrh-dev` em São Paulo (D-19) | Concluído (criado pelo responsável em 2026-12-12) |
| 2.2 | Configurar variáveis de ambiente | Concluído (`.env.local` com URL e chave publishable; chave secreta só na Fase 3) |
| 2.3 | Integrar o Supabase ao frontend (sessão do usuário) e à FastAPI (credencial restrita), conforme D-04 | Concluído no frontend (`lib/supabase/`, `proxy.ts`). Credencial da FastAPI adiada para a Fase 7, quando a FastAPI existir |
| 2.4 | Criar a modelagem PostgreSQL (§9 do contexto) | Concluído |
| 2.5 | Criar migrations versionadas | Concluído (5 migrations em `supabase/migrations/`) |
| 2.6 | Criar tabelas e relacionamentos | Concluído (aplicado no `superrh-dev` e testado) |
| 2.7 | Configurar chaves estrangeiras | Concluído (aplicado no `superrh-dev` e testado) |
| 2.8 | Criar índices (incluindo o e-mail normalizado do candidato, D-08) | Concluído (aplicado no `superrh-dev` e testado) |
| 2.9 | Configurar constraints | Concluído (aplicado no `superrh-dev` e testado) |
| 2.10 | Criar políticas RLS | Concluído (aplicado no `superrh-dev` e testado) |
| 2.11 | Definir o isolamento entre unidades | Concluído (aplicado no `superrh-dev` e testado) |
| 2.12 | Definir o acesso global do administrador | Concluído (aplicado no `superrh-dev` e testado) |
| 2.13 | Definir a proteção dos dados dos candidatos (somente leitura para RH, D-06) | Concluído (aplicado no `superrh-dev` e testado) |
| 2.14 | Definir o controle de acesso aos documentos, independente do provedor (D-03) | Concluído (aplicado no `superrh-dev` e testado) |
| 2.15 | Criar a estratégia de auditoria | Concluído (aplicado no `superrh-dev` e testado) |
| 2.16 | Testar permissões e isolamento com perfis diferentes (pgTAP, D-20) | Concluído (31/31 no `superrh-dev`, `npm run test:db`) |

---

## Fase 3 — Autenticação e gerenciamento de usuários

**Estado:** Concluído (aprovada em 2026-12-12; ressalva em 3.10) · **Depende de:** Fase 2

| # | Tarefa | Estado |
|---|---|---|
| 3.1 | Integrar o Supabase Auth | Concluído (`lib/supabase/`, `proxy.ts`, `lib/auth/dal.ts`) |
| 3.2 | Criar a tela de login | Concluído (validado no navegador: erro genérico, e-mail mantido após erro, entrada e redirecionamentos) |
| 3.3 | Implementar logout | Concluído (validado no navegador: após sair, `/painel` volta a `/entrar`) |
| 3.4 | Implementar recuperação de senha | Concluído (validado pelo responsável em 2026-12-12: e-mail recebido, link aberto, nova senha definida e entrada no painel) |
| 3.5 | Criar perfis de usuários | Concluído (`profiles` com e-mail; migration `convites_e_perfis`) |
| 3.6 | Criar o perfil de administrador geral (incluindo o primeiro administrador) | Concluído (conta criada pelo responsável no painel do Supabase; perfil `admin_geral` gravado por SQL em 2026-12-12, D-27) |
| 3.7 | Criar o perfil de responsável da unidade (D-11, D-21) | Concluído (pgTAP, integração e navegador: responsável vê e gerencia só a própria unidade) |
| 3.8 | Criar o perfil de RH | Concluído |
| 3.9 | Associar o RH à unidade correspondente | Concluído (unidade obrigatória para responsável e RH) |
| 3.10 | Criar o fluxo de convite por e-mail autorizado pelo administrador geral (D-11) | Implementado; regra do perfil validada (pgTAP e integração), erros tratados na tela (limite de envio, endereço recusado). Falta testar o link do convite recebido por e-mail (P-11) |
| 3.11 | Implementar edição e desativação de usuários | Concluído (integração e navegador: editar nome, desativar com bloqueio no Auth, reativar) |
| 3.12 | Proteger rotas | Concluído (proxy e verificação nas páginas) |
| 3.13 | Implementar autorização no backend | Concluído (integração 17/17 com sessões reais) |
| 3.14 | Validar permissões no banco | Concluído (17 testes pgTAP novos; 48/48 no `superrh-dev`) |
| 3.15 | Impedir que o RH altere o próprio nível de acesso ou a própria unidade | Concluído (ninguém altera o próprio perfil) |
| 3.16 | Testar tentativas de acesso indevido | Concluído (pgTAP 48/48, rotas, integração 17/17 com a chave publishable) |

---

## Fase 4 — Interface e dashboards

**Estado:** Concluído e aprovado em 2026-12-12 · **Depende de:** Fases 2 e 3 · P-10 resolvida na Fase 9 (D-57)

| # | Tarefa | Estado |
|---|---|---|
| 4.1 | Criar a identidade visual definitiva | Concluído (D-34; aprovado pelo responsável, com a confirmação em verde) |
| 4.2 | Criar componentes compartilhados | Concluído (`components/ui.tsx`, `confirm-button.tsx`, `panel/`) |
| 4.3 | Criar a navegação | Concluído (menu lateral e menu do celular; testado no Playwright) |
| 4.4 | Criar layouts por perfil | Concluído (D-37; testado com os três perfis) |
| 4.5 | Criar o painel administrativo geral | Concluído (visão geral com resumo e as seis unidades) |
| 4.6 | Criar os seis ambientes das unidades | Concluído (`/painel/unidades/[codigo]`; outra unidade responde 404) |
| 4.7 | Criar indicadores iniciais | Concluído na Fase 9 (D-57): o espaço reservado virou o resumo dos indicadores |
| 4.8 | Criar telas de gerenciamento de unidades | Concluído (nome e localização; desativação fora, D-38) |
| 4.9 | Criar telas de usuários | Concluído (busca sem acento, filtros por unidade e situação, confirmação para desativar) |
| 4.10 | Criar estados de carregamento | Concluído (esqueletos em todas as páginas do painel) |
| 4.11 | Criar estados vazios | Concluído (vagas, talentos, indicadores, filtros sem resultado, unidade sem equipe) |
| 4.12 | Criar mensagens de erro | Concluído (`error.tsx`, `not-found.tsx` do painel e global, avisos de falha de carregamento) |
| 4.13 | Garantir responsividade | Concluído (Playwright no celular: menu e sem rolagem horizontal; capturas conferidas) |
| 4.14 | Integrar a interface aos dados autorizados | Concluído (`lib/panel/queries.ts`, sempre com a sessão e sob RLS) |
| 4.15 | Criar dados de teste somente para desenvolvimento, identificados como fictícios (D-12) | Concluído (D-36; `npm run demo:criar` / `demo:limpar`) |

---

## Fase 5 — Banco de talentos

**Estado:** Concluído e aprovado em 2026-12-13 · **Depende de:** Fases 2 a 4 · P-01, P-02, P-04 e P-06 resolvidas por D-39 a D-42

| # | Tarefa | Estado |
|---|---|---|
| 5.1 | Criar o cadastro de candidatos | Concluído (`/painel/candidatos/novo`; função `register_candidate`; testado no banco e no Playwright) |
| 5.2 | Implementar a edição de informações | Concluído (D-40: só admin geral, com auditoria; RH não altera, testado) |
| 5.3 | Criar a visualização detalhada | Concluído (ficha `/painel/candidatos/[id]`; outra unidade responde 404) |
| 5.4 | Implementar a pesquisa | Concluído (nome, e-mail e telefone, sem acento; `search_text` no banco) |
| 5.5 | Implementar filtros | Concluído (região, origem, período, região a revisar; unidade e duplicatas para o admin geral; paginação) |
| 5.6 | Criar o histórico de recebimento | Concluído (linha do tempo: cadastro, currículos, liberações e revogações) |
| 5.7 | Integrar o armazenamento de currículos e o upload manual (D-13) | Concluído (D-39: bucket privado; assinatura e SHA-256 conferidos; envio recusado é apagado) |
| 5.8 | Implementar a consulta aos documentos | Concluído (URL assinada de 60 s, só para quem vê o candidato; testado) |
| 5.9 | Criar a classificação geográfica | Concluído (`classify_region`: variações, UF, termo mais longo; ambíguo vai para revisão) |
| 5.10 | Criar o gerenciamento das regiões | Concluído (`/painel/regioes`; 35 RAs do DF cadastradas; variações de escrita) |
| 5.11 | Criar a associação entre regiões e unidades | Concluído (na mesma tela; ligações de demonstração no `superrh-dev`) |
| 5.12 | Implementar a disponibilização de candidatos | Concluído (D-42: automática pela região, manual e revogação pelo admin geral) |
| 5.13 | Garantir o isolamento das informações internas | Concluído (observações por unidade e anotações privadas; testado no banco e na interface) |
| 5.14 | Implementar o controle de duplicidades por e-mail (D-08) | Concluído (D-41: e-mail bloqueia novo cadastro; telefone gera alerta) |


---

## Fase 6 — Gestão de vagas

**Estado:** Concluído e aprovado em 2026-12-13 · **Depende de:** Fase 5 · Decisões D-43 a D-46

| # | Tarefa | Estado |
|---|---|---|
| 6.1 | Criar o cadastro de vagas | Concluído (`/painel/vagas/nova`: rascunho ou publicada; admin geral escolhe a unidade) |
| 6.2 | Criar a edição de vagas | Concluído (`/painel/vagas/[id]/editar`; vaga encerrada não muda, no banco e na tela) |
| 6.3 | Criar o encerramento de vagas | Concluído (D-46: definitivo, com motivo; observação obrigatória para "outro motivo") |
| 6.4 | Definir cargos | Concluído (D-44: 17 cargos padronizados; `/painel/vagas/cargos`, só admin geral) |
| 6.5 | Definir a descrição da função | Concluído (descrição da função, texto livre) |
| 6.6 | Definir requisitos obrigatórios | Concluído (um por linha; até 30 itens) |
| 6.7 | Definir requisitos desejáveis | Concluído (um por linha; até 30 itens) |
| 6.8 | Definir competências | Concluído (um por linha; até 30 itens) |
| 6.9 | Definir escolaridade | Concluído (D-45: níveis fixos) |
| 6.10 | Definir a experiência necessária | Concluído (texto curto) |
| 6.11 | Definir a unidade responsável | Concluído (D-43: unidade de quem cria; não muda depois) |
| 6.12 | Criar a listagem de vagas | Concluído (`/painel/vagas`, com nº de candidatos; seção na página da unidade; vagas abertas na visão geral) |
| 6.13 | Criar filtros | Concluído (busca, situação, cargo, período; unidade para o admin geral) |
| 6.14 | Criar os status das vagas | Concluído (rascunho → aberta ⇄ pausada → encerrada; regras no trigger `validate_job`; histórico de quem fez cada mudança, visível ao admin geral) |
| 6.15 | Associar candidatos a vagas | Concluído (só candidatos liberados para a unidade da vaga; entram na Triagem) |
| 6.16 | Implementar candidaturas | Concluído (lista na vaga e "Processos seletivos" na ficha; retirada só na etapa inicial) |

---

## Fase 7 — Inteligência artificial

**Estado:** Aprovada com ressalva em 2026-12-13 (falta o teste com a IA real: 7.6 e 7.19) · **Depende de:** Fases 5 e 6 · Decisões D-47 a D-50 · P-05 bloqueia só dados reais

| # | Tarefa | Estado |
|---|---|---|
| 7.1 | Definir o serviço de processamento | Concluído (D-50) |
| 7.2 | Criar o backend Python/FastAPI | Concluído (`backend/`) |
| 7.3 | Implementar a leitura de PDFs e DOCX | Concluído |
| 7.4 | Implementar a extração de texto | Concluído |
| 7.5 | Implementar OCR e leitura de imagens (JPG/PNG, D-07) | Concluído (imagem e PDF escaneado vão como arquivo à IA; validar com IA real em 7.19) |
| 7.6 | Integrar a API de IA | Em andamento: Gemini e Claude integrados e testados sem rede; falta o teste com a chave real |
| 7.7 | Definir os schemas de extração | Concluído |
| 7.8 | Validar os dados estruturados | Concluído |
| 7.9 | Implementar a extração dos campos profissionais | Concluído |
| 7.10 | Implementar a identificação de informações ausentes | Concluído |
| 7.11 | Implementar níveis de confiança (encontrado / inferido / não identificado) | Concluído |
| 7.12 | Implementar a revisão humana | Concluído (admin geral aprova, D-48) |
| 7.13 | Implementar a comparação candidato × vaga | Concluído |
| 7.14 | Implementar o score: avaliação por critério, pesos fixos e versionados, teto por requisito obrigatório (D-09) | Concluído (v1, D-49) |
| 7.15 | Implementar justificativas | Concluído |
| 7.16 | Criar o histórico de análises (versões de modelo, prompt e pesos) | Concluído |
| 7.17 | Criar relatórios inteligentes | Concluído (`/painel/vagas/[id]/relatorio`, com botão de imprimir ou salvar em PDF) |
| 7.18 | Implementar controle de erros e reprocessamento | Concluído (3 tentativas, erro visível e botão de reprocessar) |
| 7.19 | Testar diferentes formatos de currículo (com dados fictícios até P-05) | Em andamento: PDF com texto, PDF escaneado, DOCX, PNG e JPEG fictícios testados na leitura; falta a IA real |

---

## Fase 8 — Automações e integrações

**Estado:** Concluído e aprovado em 2026-12-14 (ressalva da IA real; 8.2 e 8.16 bloqueados) · **Depende de:** Fase 7 · Decisões D-51 a D-54 · **Bloqueios:** P-05, P-07 (P-01 resolvida por D-39; P-04 resolvida para o envio manual por D-41)

| # | Tarefa | Estado |
|---|---|---|
| 8.1 | Configurar o n8n | Concluído (n8n 2.50.11 local no Node 24 portátil, `npm run n8n`; fluxo ativo) |
| 8.2 | Integrar o WhatsApp Business Platform ou provedor oficial | Bloqueado (P-07); o serviço já aceita o canal WhatsApp |
| 8.3 | Integrar o e-mail centralizado | Concluído (Gmail de teste via IMAP com senha de app; testado com e-mail real e currículo fictício) |
| 8.4 | Integrar o provedor de armazenamento escolhido | Concluído (Supabase Storage, pasta `entrada/` até a ligação ao candidato) |
| 8.5 | Criar o fluxo de recebimento | Concluído (`POST /recebimentos/json`; testado ao vivo com o simulador do n8n) |
| 8.6 | Criar o armazenamento de documentos com confirmação | Concluído (o original é guardado antes do registro) |
| 8.7 | Criar a identificação de origem | Concluído (canal, remetente, assunto e data) |
| 8.8 | Implementar a deduplicação (D-08) | Concluído (D-53) |
| 8.9 | Integrar o processamento documental | Concluído |
| 8.10 | Integrar o serviço de IA | Concluído (com IA simulada; a IA real segue a ressalva da Fase 7) |
| 8.11 | Registrar os resultados no PostgreSQL | Concluído |
| 8.12 | Implementar o controle de estados (recebido → armazenado → processado → analisado / erro) | Concluído |
| 8.13 | Implementar tentativas de reprocessamento | Concluído (fila com 3 tentativas; botão "Ler de novo" em Recebimentos) |
| 8.14 | Implementar logs | Concluído (etapas em `document_processing` e registro do serviço) |
| 8.15 | Implementar alertas de falha | Concluído (tela Recebimentos e aviso na visão geral, D-54) |
| 8.16 | Testar o fluxo completo com testes reais | Bloqueado (P-05) |

---

## Fase 9 — Recrutamento e relatórios

**Estado:** Concluído e aprovado em 2026-12-14 · **Depende de:** Fases 6 a 8 · Decisões D-55 a D-58 (P-10 resolvida)

| # | Tarefa | Estado |
|---|---|---|
| 9.1 | Criar a associação de candidatos às vagas | Concluído (Fase 6; nesta fase, a candidatura ganhou página própria) |
| 9.2 | Criar o funil de recrutamento | Concluído (funil na página da vaga, agrupado por etapa, com contagem) |
| 9.3 | Criar etapas configuráveis ou administráveis | Concluído (tela Vagas → Etapas, D-56) |
| 9.4 | Criar a movimentação de candidatos | Concluído ("Mover para…", motivo obrigatório para reprovar ou desistência, D-55) |
| 9.5 | Criar o registro de entrevistas | Concluído (situação, datas, entrevistador e resumo, D-58) |
| 9.6 | Criar avaliações | Concluído (nota de 1 a 5 com comentário, D-58) |
| 9.7 | Criar observações internas | Concluído (Fase 5; mantidas como estavam, D-22) |
| 9.8 | Criar o histórico dos processos | Concluído (linha do tempo da candidatura) |
| 9.9 | Criar indicadores por unidade | Concluído (D-57: tela Indicadores e resumo na página da unidade) |
| 9.10 | Criar relatórios consolidados | Concluído (indicadores consolidados do admin geral, prontos para imprimir) |
| 9.11 | Criar relatórios por vaga | Concluído (relatório da vaga com funil, avaliações e entrevistas) |
| 9.12 | Criar relatórios de candidatos | Concluído (relatório do candidato para imprimir, sem anotações privadas) |
| 9.13 | Criar métricas de recrutamento | Concluído (D-57) |
| 9.14 | Criar filtros e exportações, quando necessários (sujeitos a P-05) | Concluído em parte (D-58): filtros de unidade e período e CSV só de números; exportação de dados pessoais bloqueada por P-05 |
| 9.15 | Garantir a privacidade entre unidades | Concluído (RLS e pgTAP: 42 testes de recrutamento) |

---

## Fase 10 — Testes finais e publicação

**Estado:** Parte A concluída em 2026-12-14; Parte B autorizada (D-59 a D-67): modo demonstração implementado, publicação em andamento · **Depende de:** Fases 1 a 9 · **Bloqueios:** P-05, P-07, P-08, P-11

| # | Tarefa | Estado |
|---|---|---|
| 10.1 | Executar testes funcionais | Concluído na Parte A (Playwright 50/50, unitários 54/54) |
| 10.2 | Executar testes de integração | Concluído no desenvolvimento (login e convites 17/17; pgTAP 212/212). Teste com a IA real depende da chave do Gemini (ressalva da Fase 7) |
| 10.3 | Testar a autenticação | Concluído (login, desativado, sem login) |
| 10.4 | Testar a autorização | Concluído (matriz de acessos por perfil, `tests/e2e/acessos.spec.ts`) |
| 10.5 | Testar o isolamento entre unidades | Concluído (RH de outra unidade pelo endereço, listas, indicadores e CSV; RLS em pgTAP) |
| 10.6 | Testar a proteção dos documentos | Concluído (arquivo sem link assinado para quem não vê o candidato; caixa de entrada só do admin geral) |
| 10.7 | Testar o recebimento de currículos | Concluído no desenvolvimento (teste real na Fase 8; telas e serviço com testes automáticos) |
| 10.8 | Testar o processamento por IA | Concluído com fornecedor de mentira; com a IA real, pendente da chave do Gemini |
| 10.9 | Testar a comparação candidato × vaga | Concluído com fornecedor de mentira; com a IA real, pendente da chave do Gemini |
| 10.10 | Testar os fluxos de recrutamento | Concluído (telas e pgTAP) |
| 10.11 | Testar os relatórios | Concluído (relatórios e CSV) |
| 10.12 | Verificar o desempenho | Concluído no desenvolvimento (0,36 s a 0,46 s). Na demonstração, em 2026-12-15, as telas do painel levavam de 1 s a 2,3 s porque as funções da Vercel rodavam fora do Brasil e o banco fica em São Paulo; `vercel.json` passou a fixar a região `gru1` (São Paulo). Medido de novo após a publicação (mesmo dia, admin geral, página completa): visão geral 0,29 s a 0,34 s; vagas, candidatos, indicadores, recebimentos, unidades, usuários e regiões 0,18 s a 0,26 s. O primeiro acesso depois de um tempo parado ainda leva cerca de 2 s (início da função na Vercel) |
| 10.13 | Verificar a responsividade | Concluído (celular, sem rolagem horizontal) |
| 10.14 | Revisar a segurança | Concluído (cabeçalhos, segredos, dependências npm, auditoria do banco). `pip-audit` recomendado antes da produção |
| 10.15 | Corrigir problemas | Concluído (I-1 a I-5; R-1 a R-3 decididos em D-63 e D-64). Ajuste pedido em 2026-12-15: links que levam a outra página (voltar, abrir, ver, gerenciar, limpar filtros, paginação, abrir arquivo) passaram a ter visual de botão (`ButtonLink` e `buttonClass` em `components/ui.tsx`, as mesmas classes do `Button`). Continuam como texto os links no meio de frases, os nomes de candidatos e vagas nas listas e o aviso da demonstração |
| 10.16 | Revisar a documentação | Concluído (README, manual, checklist, README do banco) |
| 10.17 | Preparar a implantação na Vercel | Concluída em 2026-12-14: demonstração publicada em `superrh-intelligence-flame.vercel.app`, com os 4 perfis, os bloqueios e o isolamento entre unidades conferidos no site publicado |
| 10.18 | Implantar o backend Python em serviço compatível | Bloqueado (P-07) |
| 10.19 | Configurar o n8n em infraestrutura apropriada | Bloqueado (P-07) |
| 10.20 | Configurar as variáveis de ambiente de produção | Pendente |
| 10.21 | Executar testes em produção | Pendente |
| 10.22 | Documentar operação e manutenção | Concluído para o desenvolvimento (`docs/operacao.md`); completar na Parte B |

## Etapa extra — Formulário de envio de currículo (D-68)

**Estado:** autorizada pelo responsável em 2026-12-16 ("autorizo"). Implementada e testada no desenvolvimento; uso com dados reais depende de P-05.

| # | Atividade | Estado |
|---|---|---|
| F.1 | Página pública `/enviar-curriculo` (nome, telefone, região, currículo, consentimento) | Concluído |
| F.2 | Envio por e-mail para a caixa de currículos, pela mesma conta Gmail (SMTP com senha de app) | Concluído; falta o responsável configurar a senha de app e testar com currículo fictício |
| F.3 | Serviço e banco usam nome, telefone e região do formulário; o e-mail da caixa não vira e-mail do candidato | Concluído (pgTAP, pytest) |
| F.4 | n8n repassa o corpo do e-mail | Concluído; reimportar o fluxo no n8n |
| F.5 | Resposta automática do WhatsApp Business com o link | Pendente (responsável, no aplicativo) |
| F.6 | Aviso de privacidade definitivo | Bloqueado (P-05) |

---

## Decisões pendentes e o que bloqueiam

| ID | Tema | Bloqueia |
|---|---|---|
| P-01 | Provedor de armazenamento dos originais | 5.7, 5.8, 8.4 |
| P-02 | Edição do cadastro central | 5.2, 7.12 |
| P-04 | Duplicidade: sem e-mail, "informações novas", histórico | 5.14, 8.8 |
| P-05 | LGPD | Entrada de dados reais; 8.16; Fase 10 |
| P-06 | Regra de disponibilização | 5.12 |
| P-07 | Fornecedores e custos | 7.1, 7.6, 8.1, 8.2, 10.18, 10.19 |
| P-08 | Repositório e portfólio | Publicação do repositório |
| P-09 | Ferramentas de teste da aplicação (unitário e ponta a ponta) | Fases 4 em diante |
| ~~P-10~~ | ~~Indicadores (KPIs)~~ — resolvida por D-57 | — |
