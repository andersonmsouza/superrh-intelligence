# SuperRH Intelligence — Contexto do Projeto

> Fonte única de verdade do projeto. Consultar antes de iniciar qualquer fase.
> Documento de origem: `SUPER RH INTELLIGENCE.md` (prompt mestre, preservado na raiz).
> Última atualização: 2026-12-12 — planejamento validado com o responsável pelo projeto.

---

## 1. Visão global

**Nome:** SuperRH Intelligence.
**Organização:** Rede de supermercados do Distrito Federal (cliente não identificado nesta cópia pública) — Distrito Federal, Brasil.
**Natureza:** sistema **real**, para uso pelo cliente, que também fará parte do portfólio do responsável (ver D-01).

**Objetivo:** plataforma inteligente e centralizada de recrutamento, gestão de currículos, banco de talentos, processos seletivos e análise de candidatos com inteligência artificial.

A administração geral acompanha o recrutamento de toda a rede; cada unidade tem seu próprio ambiente de trabalho, com isolamento das informações internas.

O sistema deve ser profissional, escalável, seguro, responsivo e preparado para expansões futuras.

### Papel da IA de desenvolvimento

Atuar como arquiteto de software sênior e engenheiro full-stack, mantendo a coerência arquitetural, preservando as decisões aprovadas, documentando o progresso e executando somente as etapas autorizadas. Não inventar requisitos, não alterar decisões aprovadas silenciosamente e não implementar fora do escopo autorizado.

---

## 2. Estrutura da organização

Seis unidades (nomes definidos pelo responsável em 2026-12-12; migration `nomes_das_unidades`):

| Código | Nome | Localização |
|---|---|---|
| 01 | Samambaia I | Samambaia |
| 02 | Samambaia II | Samambaia |
| 03 | Samambaia III | Samambaia |
| 04 | Ceilândia I | Ceilândia |
| 05 | Ceilândia II | Ceilândia |
| 06 | Recanto das Emas | Recanto das Emas |

> Associação código → nome confirmada pelo responsável em 2026-12-12.

**Sete ambientes lógicos:** 1 painel administrativo geral + 6 painéis de unidade.

Cada unidade possui seus próprios processos seletivos, vagas, entrevistas, avaliações, observações e indicadores. O administrador geral tem acesso consolidado a todas.

---

## 3. Perfis de acesso

### 3.1 Administrador geral
Acesso global. Responsabilidades:
- Visualizar todas as unidades, candidatos e currículos.
- Gerenciar usuários, incluindo **autorizar o cadastro do responsável de cada unidade** (ver D-11).
- Criar, editar, desativar e renomear unidades.
- Gerenciar as associações entre regiões e unidades.
- Consultar vagas, processos seletivos e relatórios gerais.
- Visualizar indicadores consolidados e individuais.
- Acompanhar o funcionamento das integrações.
- Auditar atividades do sistema. As operações do próprio administrador também são auditadas.

### 3.2 Responsável (admin) da unidade
Usuário de uma unidade cujo cadastro é autorizado pelo administrador geral e concluído por convite enviado ao e-mail desse futuro responsável (D-11).
- Tem todas as permissões do RH da unidade e, além delas, pode **convidar e desativar usuários de RH da própria unidade** (D-21).
- Não pode criar outro responsável de unidade, alterar o próprio papel ou a própria unidade, nem agir sobre outras unidades.

### 3.3 RH da unidade
Cada profissional está associado a uma unidade. Permissões:
- Visualizar os candidatos disponibilizados para sua unidade.
- Consultar os currículos autorizados.
- Ler os dados centrais do candidato **somente para leitura** (D-06).
- Gerenciar vagas e candidaturas da própria unidade.
- Acompanhar processos seletivos e atualizar suas etapas.
- Registrar entrevistas, avaliações e observações internas.
- Consultar indicadores da própria unidade.

O RH **não** acessa informações internas de outras unidades e **não** pode alterar o próprio nível de acesso nem a própria unidade.

### 3.4 Regra fundamental de isolamento
- O isolamento existe no **banco de dados e no backend**. Esconder informações na interface não basta.
- Mecanismos: Supabase Auth, PostgreSQL Row Level Security (RLS), autorização no backend e validação de permissões.
- O administrador geral consulta todas as unidades, e suas operações são auditadas.

---

## 4. Banco centralizado de candidatos

O banco de talentos é **centralizado**. Disponibilizar um candidato para mais de uma unidade **não** significa compartilhar seu histórico interno.

Duas responsabilidades distintas:
- **Visibilidade do candidato** (`candidate_units`): quais unidades podem consultar o cadastro e o currículo.
- **Processo seletivo** (`job_applications`): a participação do candidato em uma vaga específica de uma unidade.

Um candidato compartilhado pode participar de processos independentes em unidades diferentes.

**Isolados por unidade e/ou processo:** entrevistas, observações internas, avaliações, decisões de recrutamento, histórico de movimentação e anotações privadas.

**Observações × anotações privadas (D-22):**
- **Observações internas:** visíveis a toda a equipe da unidade.
- **Anotações privadas:** visíveis apenas ao autor e ao administrador geral.

- O RH de uma unidade não vê esses dados de outra unidade.
- O administrador geral vê os registros de todas as unidades.
- **Não** existe transferência automática de processos entre unidades.

**Dados centrais do candidato** (nome, contatos, região, dados extraídos do currículo): somente leitura para o RH das unidades (D-06). A política de correção e edição do cadastro central está pendente (P-02).

---

## 5. Recebimento e armazenamento de currículos

**Canais centralizados:**
1. WhatsApp da rede: só resposta automática com o link do formulário de envio (D-68); o sistema não lê o WhatsApp.
2. E-mail da rede, que recebe também os envios do formulário (D-68).
3. **Upload manual** pela plataforma: canal previsto na estrutura (D-13). Os detalhes de implementação serão definidos depois.

Não haverá seis números de WhatsApp nem seis caixas de entrada.

**Fluxo planejado:**

```
WhatsApp / E-mail / Upload manual
  → n8n (recebimento e encaminhamento; upload manual entra direto pela plataforma)
  → Armazenamento de documentos originais (provedor a definir: D-03 / P-01)
  → Processamento documental (FastAPI)
  → Inteligência artificial (FastAPI)
  → PostgreSQL (Supabase)
  → SuperRH Intelligence
```

**Formatos aceitos (D-07):**
- Documentos: PDF e DOCX.
- Imagens: JPG/JPEG e PNG, incluindo fotos de currículos enviadas pelo WhatsApp, com OCR ou leitura de imagem quando necessário.
- Mensagem sem anexo (apenas texto): registrada como recebimento **sem documento** e encaminhada para revisão manual. Não gera candidato automaticamente.
- Outros formatos: rejeitados com registro do motivo.

**Requisitos do fluxo:**
- Recebimento automatizado e identificação da origem (WhatsApp, e-mail ou upload).
- Registro da data de recebimento.
- Identificação de duplicidades (D-08).
- Armazenamento do original **confirmado** antes de considerar o recebimento concluído.
- Controle de estado do processamento, tentativas automáticas em caso de falha, logs, identificação de erros e reprocessamento.
- Rastreabilidade do recebimento até a análise.

**Estados do documento:** recebido → armazenado → processado → analisado, além de erro. Receber um currículo não significa que ele foi processado.

### 5.1 Duplicidade e substituição (D-08)
- **Critério de duplicidade:** o e-mail do candidato, normalizado (minúsculas, sem espaços).
- **Substituição:** se o novo currículo trouxer informações novas, ele **substitui** o antigo como currículo vigente.
- Resolvido por D-41 (envio manual) e D-53 (canais automáticos):
  - candidatos sem e-mail: o telefone só gera alerta de possível duplicata, sem juntar cadastros;
  - "informações novas": no envio manual, quem envia decide; nos canais automáticos, o currículo recebido passa a ser o vigente;
  - o currículo antigo fica como histórico inativo (prazo de retenção: P-05).

---

## 6. Inteligência artificial

A IA é uma ferramenta de **apoio**. A decisão final é sempre humana.

### 6.1 Extração de currículos
Interpretar documentos digitais e digitalizados (OCR quando necessário) e extrair:
nome, telefone, e-mail, região administrativa ou cidade declarada, escolaridade, cursos, certificações, empresas anteriores, cargos, períodos, tempo de experiência, atividades, competências, cargo pretendido e disponibilidade (quando declarada).

- Saída em JSON validado por schema.
- Não inventar informações ausentes.
- Cada campo é classificado como **encontrado no currículo**, **inferido com baixa confiança** ou **não identificado**.
- Os dados podem ser revisados e corrigidos por humanos. Quem edita o cadastro central está pendente (P-02).

### 6.2 Comparação candidato × vaga
**Critérios:** experiência profissional, escolaridade, cursos e certificações, competências, experiência relacionada à função, requisitos obrigatórios e requisitos desejáveis.

**Saída:** score de 0 a 100, pontos fortes, requisitos atendidos e não atendidos, informações ausentes, pontos a confirmar e justificativa.

**Método de cálculo (D-09):**
- O modelo avalia **cada critério separadamente**, com uma nota e uma justificativa.
- O score final é calculado **pelo código**, com **pesos fixos e versionados**. O modelo não produz o número final.
- Requisito obrigatório não atendido **limita o score a um teto**, para que o candidato não apareça como compatível.
- Os pesos e o teto serão definidos e aprovados na Fase 7.
- O score **nunca** é decisão automática de contratação ou rejeição.

### 6.3 Relatórios inteligentes
Perfil dos candidatos, compatibilidade com vagas, distribuição de competências, experiências, necessidades de recrutamento, indicadores de processos e informações gerenciais.
- Usar apenas dados existentes.
- Nunca apresentar estimativas como fatos.

### 6.4 IA responsável
- Não usar idade, gênero, raça, religião, deficiência ou outros atributos protegidos como critério.
- Não inferir atributos sensíveis a partir de nome, foto, endereço ou outros dados.
- Priorizar critérios profissionais ligados à vaga.
- Registrar resultados, versões dos modelos, critérios, pesos e revisões humanas.
- A arquitetura deve permitir trocar o modelo de IA sem reconstruir a aplicação.

---

## 7. Classificação geográfica

- Identificar a região administrativa ou cidade declarada pelo candidato e normalizar variações de escrita (ex.: "Ceilandia" → "Ceilândia", "Samambaia DF" → "Samambaia").
- Não inventar região. Região desconhecida ou ambígua vai para revisão manual.
- O mapeamento região → unidade é **manual**, feito pelo administrador geral. Uma região pode estar associada a várias unidades.
- **Sem** cálculo de distância, mapas ou algoritmos geográficos.
- O cadastro de regiões é configurável, sem quantidade fixa.

**Estrutura:** `units`, `regions`, `unit_regions`, `candidates`, `candidate_units`.

**Disponibilização (D-05):** apenas a **estrutura** será criada agora. `candidate_units` registra cada disponibilização efetiva, com origem (automática por região ou manual), data e responsável. Associar uma região a uma unidade **não** dá acesso irrestrito aos dados internos do candidato. A regra de disponibilização está pendente (P-06):
- automática na chegada ou com aprovação;
- quem vê candidatos de região desconhecida;
- quais unidades veem candidatos cadastrados manualmente.

---

## 8. Arquitetura tecnológica

### 8.1 Componentes

| Camada | Tecnologia |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS 4 — hospedagem na Vercel |
| Banco e autenticação | Supabase Auth, PostgreSQL, RLS, migrations versionadas |
| Backend de processamento | Python + FastAPI |
| Automação | n8n, WhatsApp Business Platform (ou provedor oficial compatível), e-mail, Google Drive API (se mantido: P-01) |
| Armazenamento de originais | **A definir** (D-03 / P-01): Google Drive ou Supabase Storage |
| IA | API de modelo compatível com extração documental e análise estruturada; OCR quando necessário; validação por schema — fornecedor a definir (P-07) |

**Base existente (D-02):** o projeto Next.js já foi inicializado (create-next-app; Next 16.5.1, React 19.3.1, Tailwind 4.3.3, TypeScript strict, ESLint, alias `@/*`, `cacheComponents` habilitado). A Fase 1 parte dessa base e não reinicializa o projeto.

> Atenção: esta versão do Next.js tem mudanças incompatíveis com versões anteriores. Antes de escrever código, consultar `node_modules/next/dist/docs/` (ver `AGENTS.md`).

### 8.2 Divisão de responsabilidades (D-04)

| Componente | Responsabilidade | Acesso ao banco |
|---|---|---|
| **Frontend (Next.js)** | Interface, leitura e escrita dos dados de negócio | Com a sessão do usuário (Supabase Auth). **Sempre sob RLS.** |
| **FastAPI** | Somente processamento documental e IA: extração de texto, OCR, chamadas ao modelo, validação de schema, gravação de resultados | Credencial de serviço restrita às tabelas de processamento e análise; valida a permissão de quem solicita |
| **n8n** | Somente recebimento e encaminhamento: WhatsApp e e-mail → armazenamento → chamada à FastAPI | Não grava dados de negócio diretamente; registra recebimentos por meio da FastAPI |

**Regras:**
- O isolamento entre unidades é garantido pelo RLS. Nenhum componente usa a chave de serviço do Supabase para servir dados ao usuário.
- **Exceção controlada (D-24):** o servidor do Next.js usa a chave de serviço **somente** no fluxo de convite e desativação de usuários (Supabase Auth Admin), e só depois de confirmar no banco que quem executa tem permissão. A chave fica em variável sem prefixo `NEXT_PUBLIC_`, em módulo exclusivo do servidor, e nunca chega ao navegador.
- Chaves privadas nunca vão para o frontend.
- Processamento demorado não roda em funções serverless da Vercel.

### 8.3 Armazenamento de documentos (D-03)
A estrutura será **independente do provedor**:
- o banco guarda `storage_provider` e `storage_key`, nunca uma URL pública;
- o acesso ao arquivo sempre passa por uma camada que verifica a permissão.

Opções em avaliação (P-01):
- **(a) Supabase Storage:** URLs temporárias assinadas e políticas de acesso integradas ao RLS (recomendação técnica);
- **(b) Google Drive:** o backend lê o arquivo e o entrega ao usuário depois de checar a permissão. O Drive não oferece URLs temporárias assinadas, exigidas pela seção 10.

### 8.4 Integrações
- Não escolher fornecedores ou serviços pagos sem avaliar custos, limitações e alternativas (P-07).
- Não assumir que qualquer integração já está configurada.
- Uma integração só está concluída com credenciais, serviços, permissões e testes reais.

---

## 9. Modelagem de dados prevista

Refinada e aprovada na Fase 2.

| Grupo | Entidades |
|---|---|
| Usuários e organização | `profiles` (ligado ao `auth.users` do Supabase, sem duplicar a autenticação), `units`, `regions`, `unit_regions`, convites de usuário (D-11) |
| Candidatos e documentos | `candidates`, `candidate_units`, `resumes`, `document_processing` |
| Vagas e processos | `jobs`, `job_applications`, `recruitment_stages` (padrão global + complementos por unidade, D-23), `interviews` |
| IA | `ai_analyses` (com versão do modelo, versão do prompt, critérios e pesos) |
| Informações internas | `candidate_notes` |
| Segurança e auditoria | `audit_logs` |

**Diretrizes:**
- Relacionamentos, chaves estrangeiras, índices, constraints, timestamps e políticas de integridade.
- E-mail normalizado do candidato com índice para deduplicação (D-08).
- `resumes` com marcação de currículo vigente; a política de histórico está pendente (P-04).
- Não confundir disponibilização (`candidate_units`) com candidatura (`job_applications`).
- Avaliações, entrevistas e observações associadas à unidade e/ou ao processo seletivo.

---

## 10. Segurança, privacidade e LGPD

**Requisitos:**
- Autenticação segura, autorização por perfil, isolamento entre unidades e RLS.
- Proteção de credenciais, validação de entradas e tratamento de erros.
- Acesso a documentos controlado; URLs temporárias assinadas para documentos privados.
- Logs de auditoria e proteção contra acesso indevido.
- Política de retenção e exclusão, anonimização quando aplicável e controle de acesso a dados pessoais.

**Regras:**
- Respeitar a LGPD.
- Não armazenar dados pessoais sem finalidade definida.
- Nenhum documento ou dado pessoal acessível por link público.
- Nenhuma chave privada no frontend.
- A interface nunca é mecanismo de segurança.

**Itens de LGPD pendentes (P-05):**
- base legal e aviso de privacidade ao candidato;
- prazo de retenção;
- atendimento a pedidos de acesso e exclusão;
- transferência internacional de dados para o provedor de IA (art. 33);
- minimização dos dados extraídos (foto, data de nascimento, estado civil, endereço completo).

> **Restrição de segurança:** como o sistema é real, **currículos reais não entram no sistema** até os itens de P-05 serem decididos. Desenvolvimento e demonstrações usam dados fictícios, sempre identificados.

**Portfólio (D-01):**
- Nenhum dado real de candidato, credencial ou documento interno vai para o repositório, capturas de tela ou demonstrações públicas.
- A visibilidade do repositório e a forma de exibição no portfólio estão pendentes (P-08).

---

## 11. Fora do escopo atual

- **Contato com candidatos** (mensagens, convites, agendamento de entrevistas pelo WhatsApp): feito por um humano quando decidir entrevistar (D-17). Uma estratégia automatizada poderá ser planejada depois.
- Portal do candidato e autoatendimento.
- Contratação ou rejeição automática.
- Cálculo de distância ou mapas geográficos.
- Transferência automática de processos entre unidades.

---

## 12. Roadmap oficial — dez fases

Sequência obrigatória. Tarefas detalhadas e estados em `TASKS.md`.

| Fase | Nome | Objetivo |
|---|---|---|
| 1 | Fundação do projeto | Preparar a infraestrutura inicial a partir da base Next.js existente |
| 2 | Banco de dados e segurança | Modelagem, migrations, RLS, isolamento e auditoria |
| 3 | Autenticação e usuários | Login, convites, perfis, proteção de rotas e autorização |
| 4 | Interface e dashboards | Navegação, layouts por perfil, painéis e indicadores |
| 5 | Banco de talentos | Cadastro e consulta centralizada, regiões, disponibilização e duplicidade |
| 6 | Gestão de vagas | Vagas por unidade, requisitos e candidaturas |
| 7 | Inteligência artificial | Extração, revisão humana, score explicável e relatórios |
| 8 | Automações e integrações | n8n, WhatsApp, e-mail, armazenamento e controle de estados |
| 9 | Recrutamento e relatórios | Funil, entrevistas, avaliações, indicadores e relatórios |
| 10 | Testes finais e publicação | Validação completa e implantação |

**Ajustes aprovados ao roadmap:**
- **Fase 1:** parte do projeto Next.js existente (D-02).
- **Fase 4:** dados de teste permitidos **apenas no ambiente de desenvolvimento, sempre identificados como fictícios**. Indicadores reais nunca usam dados simulados (D-12).
- **Fases 5 e 7:** upload manual previsto como canal de entrada (D-13).
- **Ferramentas de teste, ambientes e infraestrutura de testes:** estrutura agora, mecanismos definidos depois (P-09).

**Dependências entre fases:**
- A Fase 1 estabelece a fundação técnica.
- A Fase 2 estabelece dados e segurança.
- A Fase 3 depende da infraestrutura de autenticação e autorização (Fase 2).
- A Fase 4 depende dos perfis, permissões e estrutura de dados (Fases 2 e 3).
- A Fase 5 depende do banco e dos acessos (Fases 2 a 4).
- A Fase 6 depende da estrutura de candidatos (Fase 5).
- A Fase 7 depende dos dados, documentos e vagas (Fases 5 e 6), além das decisões P-01 e P-07.
- A Fase 8 conecta os canais externos ao processamento (Fase 7), além das decisões P-01, P-05 e P-07.
- A Fase 9 consolida processos e indicadores (Fases 6 a 8), além da decisão P-10.
- A Fase 10 valida o conjunto completo.

As dependências podem ser refinadas tecnicamente. Alterar a sequência ou o escopo exige justificativa e aprovação.

---

## 13. Regras obrigatórias de desenvolvimento

1. Trabalhar uma fase por vez.
2. Consultar a documentação antes de iniciar cada fase.
3. Respeitar os requisitos e decisões aprovados.
4. Não antecipar funcionalidades de fases futuras.
5. Não modificar módulos aprovados sem justificativa.
6. Preservar funcionalidades que já funcionam.
7. Informar os caminhos dos arquivos criados ou modificados.
8. Entregar arquivos completos quando criar ou modificar código, sempre que possível.
9. Não deixar código incompleto ou simulado sem identificação.
10. Não inventar dados reais.
11. Não expor credenciais.
12. Não afirmar que testes passaram sem executá-los.
13. Documentar problemas e limitações.
14. Priorizar soluções simples, seguras e sustentáveis.
15. Evitar dependências desnecessárias.
16. Evitar retrabalho e alterações estruturais desnecessárias.
17. Atualizar os documentos permanentes após cada implementação.
18. Solicitar aprovação antes de avançar para outra fase.

Melhorias importantes são apresentadas como proposta, com impactos explicados, antes de alterar decisões aprovadas.

### Ciclo de cada fase
- **A. Planejamento:** consultar `PROJECT_CONTEXT.md`, `DEVELOPMENT_LOG.md` e `TASKS.md`; identificar dependências, entregáveis e riscos.
- **B. Implementação:** somente o escopo autorizado; preservar módulos existentes; manter padrões; atualizar documentação.
- **C. Testes:** executar, corrigir, validar e documentar.
- **D. Revisão:** apresentar arquivos alterados, resultados de testes, pendências e comparação com critérios de aceitação.
- **E. Aprovação:** aguardar autorização **expressa**. Silêncio, conclusão automática ou recomendação da ferramenta não são autorização.

### Controle de mudanças
Se uma decisão anterior precisar mudar:
1. identificar o problema;
2. explicar a limitação técnica;
3. apresentar a alternativa;
4. explicar os impactos;
5. aguardar autorização;
6. atualizar a documentação.

Requisitos de negócio não mudam por conveniência de implementação. Funcionalidades aprovadas não são removidas sem autorização.

---

## 14. Registro de decisões

### 14.1 Decisões aprovadas (2026-12-12)

| ID | Decisão |
|---|---|
| D-01 | Sistema real para o cliente, que também integrará o portfólio do responsável. Dados reais nunca vão para o repositório ou para demonstrações públicas. |
| D-02 | A base Next.js já existe. A Fase 1 parte dela, sem reinicializar o projeto. |
| D-03 | O armazenamento de originais fica estruturado de forma independente do provedor (`storage_provider` + `storage_key`). A escolha final vai para P-01. |
| D-04 | Frontend sob RLS com a sessão do usuário; FastAPI só para processamento e IA; n8n só para recebimento e encaminhamento. |
| D-05 | Disponibilização de candidatos: apenas a estrutura (`candidate_units` com origem, data e responsável). A regra vai para P-06. |
| D-06 | Dados centrais do candidato são somente leitura para o RH das unidades. A política de edição vai para P-02. |
| D-07 | Formatos: PDF, DOCX, JPG/JPEG e PNG. Mensagem sem anexo é registrada para revisão manual. Outros formatos são rejeitados com registro. |
| D-08 | Duplicidade por e-mail normalizado. Currículo novo com informações novas substitui o antigo como vigente. Detalhes em P-04. |
| D-09 | Score: o modelo avalia cada critério; o código calcula a nota com pesos fixos e versionados; requisito obrigatório não atendido limita o score. Pesos definidos na Fase 7. |
| D-11 | O administrador geral autoriza o cadastro do responsável de cada unidade; o cadastro é concluído por convite enviado ao e-mail do futuro responsável. |
| D-12 | Dados de teste apenas em desenvolvimento, sempre identificados. Indicadores reais nunca usam dados simulados. |
| D-13 | Upload manual pela plataforma é canal previsto na estrutura. Detalhes de implementação ficam para depois. |
| D-17 | Contato com candidatos é feito por um humano quando decidir entrevistar. Automação poderá ser planejada depois. |
| D-18 | `CLAUDE.md` na raiz aponta para os documentos permanentes e as regras de desenvolvimento, e importa `AGENTS.md`. |
| D-19 | Ambientes: um projeto Supabase de desenvolvimento (`superrh-dev`) agora; o de produção na Fase 10. Região: São Paulo (dados no Brasil). |
| D-20 | Testes de RLS em SQL (pgTAP) com `supabase test db`, usando apenas usuários e dados fictícios desfeitos ao final (`ROLLBACK`). **Ajuste aprovado em 2026-12-12:** os testes rodam no projeto de desenvolvimento `superrh-dev`, sem Docker, por `npm run test:db` (`scripts/pgtap-remoto.mjs`). O motivo do script: `supabase test db` exige Docker mesmo com `--remote`. Motivos: o WSL 2 não está instalado, e a licença do Docker Desktop é paga para empresas acima de 250 funcionários ou US$ 10 mi de faturamento. Supabase local fica opcional para o futuro. Restrição: só vale enquanto o `superrh-dev` não tiver dados reais. |
| D-21 | O responsável da unidade tem as permissões do RH e pode convidar e desativar usuários de RH da própria unidade. Resolve P-03. |
| D-22 | Observações internas são visíveis à unidade; anotações privadas, só ao autor e ao administrador geral. |
| D-23 | Etapas de recrutamento: padrão global definido pelo administrador geral, com etapas complementares por unidade. |
| D-24 | A chave de serviço do Supabase é usada **apenas** no servidor do Next.js, no fluxo de convite e desativação de usuários, após verificar a permissão de quem executa. Ajusta a redação da D-04. |
| D-25 | Supabase CLI como dependência de desenvolvimento do projeto, com versão fixada. Migrations imperativas versionadas em `supabase/migrations/`. |
| D-26 | **Delegação aprovada em 2026-12-12:** o responsável autorizou seguir o projeto com as recomendações técnicas do assistente, ajustando depois quando necessário. Avançar de fase continua exigindo aprovação expressa. Pendências `P-xx` de negócio, custo e LGPD continuam sendo decididas pelo responsável. |
| D-27 | Primeiro admin geral: o responsável cria a própria conta pelo painel do Supabase, e o perfil `admin_geral` é gravado por um comando SQL aprovado. O e-mail não fica no código nem nas migrations. |
| D-28 | Convites usam `inviteUserByEmail` do Supabase Auth. Em desenvolvimento, o SMTP padrão só entrega a membros da equipe do Supabase (2 e-mails por hora). Produção exige SMTP próprio (P-11). |
| D-29 | Login por e-mail e senha. A senha é definida ao aceitar o convite; a recuperação é por e-mail (PKCE). Senha mínima de 10 caracteres, com maiúscula, minúscula e número. |
| D-30 | Perfis: a chave secreta só cria a conta no Auth. O perfil é gravado com a sessão de quem convida, sob RLS: admin geral cria qualquer perfil; responsável da unidade só RH da própria unidade. O perfil só é aceito para uma conta convidada há menos de 1 hora, que nunca entrou, e com o mesmo e-mail. Se o banco recusar, a conta é apagada. Ninguém altera o próprio perfil, nem o admin geral. |
| D-31 | Desativação em duas camadas: perfil inativo (o RLS corta os dados na hora) e conta bloqueada no Auth (não entra mais). A reativação desfaz as duas. |
| D-32 | MFA (TOTP) fica para a fase final de segurança, com prioridade para o admin geral. |
| D-33 | Testes da Fase 3: pgTAP (`npm run test:db`) e integração contra o `superrh-dev` com usuários fictícios `@example.com`, apagados ao final (`npm run test:auth`). Ferramentas de teste da interface: P-09, Fase 4. |
| D-34 | Identidade visual definitiva (Fase 4), própria e sem a marca do cliente, inspirada em etiquetas de gôndola: fundo `#fafaf7`, tinta `#1d1d1b`, fonte Archivo (estreita nos títulos) e tema escuro automático. Cores com função fixa: **amarelo** (`tag`) para ações principais e item ativo do menu; **vermelho** (`offer`) só para erros e ações que removem algo; **verde** (`fresh`) para estados positivos e confirmação de que uma alteração foi salva (pedido do responsável em 2026-12-12). A cor nunca é a única informação: texto ou ícone dizem o mesmo. |
| D-35 | Testes da interface: Vitest para regras puras (`npm run test:unit`) e Playwright com o Chrome instalado contra `next start` na porta 3100 (`npm run test:e2e`). Resolve P-09. |
| D-36 | Dados fictícios de demonstração no `superrh-dev` (`npm run demo:criar` / `demo:limpar`): 15 usuários e, desde a Fase 5, 13 candidatos com currículos em PDF gerados pelo script, todos `@example.com` e com "(Fictício)" no nome; senhas só em `.env.demo.local` (fora do Git). Se nenhuma região estiver ligada a unidades, o script liga as regiões das próprias unidades (configuração, ajustável em `/painel/regioes`). O script recusa outro projeto. |
| D-37 | Navegação por perfil: admin geral vê Visão geral, Unidades e Usuários; responsável vê Minha unidade e Equipe; RH vê Minha unidade. Responsável e RH entram direto na própria unidade. A interface só organiza: o acesso é decidido pelo RLS e pelo servidor. |
| D-38 | Gestão de unidades na Fase 4: o admin geral altera só nome e localização. Desativar unidade não é oferecido, porque hoje uma unidade desativada continuaria acessível à própria equipe; o efeito desejado será decidido pelo responsável antes. |
| D-39 | **Resolve P-01** (recomendação aceita ao autorizar a Fase 5, 2026-12-12): originais em **Supabase Storage**, bucket privado `curriculos` (10 MB, PDF/DOCX/JPG/PNG). Caminho `<candidato>/<uuid>.<ext>`; o banco guarda provedor e chave, nunca URL. Leitura só por URL assinada de 60 segundos, criada com a sessão de quem pode ver o candidato; as políticas do Storage usam as mesmas regras do banco. O servidor confere a assinatura do arquivo (primeiros bytes) e calcula o SHA-256 antes de registrar. |
| D-40 | **Resolve P-02** (idem): só o **admin geral** corrige o cadastro central (nome, contatos, região, cargo pretendido), com auditoria. As unidades leem e registram observações internas. |
| D-41 | **Resolve P-04** (idem): o e-mail normalizado continua sendo a chave de duplicidade (D-08); e-mail repetido não cria outro cadastro (quem já vê o candidato recebe o link; quem não vê só é avisado, sem dados). Sem e-mail, o telefone (8 últimos dígitos) só gera **alerta** de possível duplicata para o admin geral; nada é juntado automaticamente. No envio manual, quem envia decide se o novo currículo vira o vigente; o anterior fica como histórico inativo (prazo de retenção segue P-05). Arquivo idêntico (mesmo SHA-256) para o mesmo candidato é recusado. |
| D-42 | **Resolve P-06** (idem): disponibilização **automática pela região**: candidato com região identificada ou revisada fica disponível para as unidades ligadas à região, inclusive quando a ligação é feita depois. Região desconhecida ou ambígua: só o admin geral vê e decide (revisão ou liberação manual). Cadastro manual feito por uma unidade fica disponível para ela. Revogação é do admin geral e não é desfeita pela região; desligar uma região de uma unidade não retira liberações já feitas. As 35 regiões administrativas do DF vêm cadastradas; as ligações região → unidade são configuração do admin geral. |
| D-43 | **Gestão de vagas** (Fase 6, aprovada em 2026-12-13): RH e responsável da unidade criam, editam e mudam a situação das vagas da própria unidade; o admin geral, de qualquer unidade. A unidade da vaga é a de quem cria (o admin geral escolhe) e não muda depois. Vagas não são apagadas pela interface. |
| D-44 | **Cargos padronizados**: lista única da rede, mantida pelo admin geral (17 cargos iniciais de supermercado). Toda vaga aberta tem cargo; o título continua livre ("Operador(a) de caixa — turno da noite"). Cargo desativado some das vagas novas, mas as vagas que já o usam ficam como estão. |
| D-45 | **Escolaridade em níveis fixos**: fundamental incompleto/completo, médio incompleto/completo, técnico, superior incompleto/completo (ou "não exigida"). Requisitos obrigatórios, desejáveis e competências são listas (um item por linha, até 30). |
| D-46 | **Ciclo da vaga**: rascunho → aberta ⇄ pausada → encerrada. Encerrar é definitivo e exige motivo (preenchida, cancelada, outro com observação); para abrir de novo, a vaga é duplicada como rascunho. Candidatos só entram em vaga aberta, só se liberados para a unidade da vaga, e começam na etapa Triagem. Uma candidatura só pode ser retirada (associação por engano) enquanto não avançou de etapa e a vaga não está encerrada. Mover etapas, entrevistas e avaliações ficam para a Fase 9; página pública de vagas não está no escopo. **Histórico da vaga** (ajuste da revisão, 2026-12-13): a página da vaga mostra ao admin geral quem criou, editou, publicou, pausou, reabriu, encerrou, adicionou ou retirou candidatos, lido da auditoria imutável; RH e responsável não veem (a leitura da auditoria continua só do admin geral). A tela geral de auditoria fica para a Fase 8 (8.14). |
| D-47 | **P-07, parte da IA em desenvolvimento** (decidido em 2026-12-13): a Fase 7 usa o **Google Gemini na camada gratuita**. O fornecedor fica numa camada trocável, escolhida por configuração (`IA_PROVEDOR`): Gemini e Claude (Anthropic) implementados desde já; o modelo de produção será escolhido na apresentação do projeto, comparando os resultados. Cada análise grava fornecedor e modelo. **Dados reais nunca passam pela camada gratuita** (o Google pode usar o conteúdo dela). Hospedagem do serviço e orçamento de produção continuam em P-07 (Fase 10). O modelo de IA nunca roda no computador dos usuários: só no servidor. |
| D-48 | **Revisão humana da extração** (resto de P-02, decidido em 2026-12-13): os dados extraídos aparecem como "sugestões da IA", com o nível de confiança de cada campo (encontrado, inferido, não identificado). Só o **admin geral** aprova (podendo corrigir) a passagem para o perfil profissional do candidato; as unidades leem. A comparação com a vaga não espera a aprovação: usa o perfil aprovado se houver, senão a extração mais recente, e registra qual usou. |
| D-49 | **Score v1** (D-09, decidido em 2026-12-13): pesos experiência relacionada à função 30, requisitos obrigatórios 25, requisitos desejáveis 15, competências 15, escolaridade 10, cursos e certificações 5. O modelo avalia cada critério com nota e justificativa; o código calcula. Requisitos: atendido vale 1, sem informação 0,5, não atendido 0. Escolaridade é comparada pelo código (nível do candidato × mínimo da vaga). Critério sem conteúdo na vaga (ex.: sem requisitos desejáveis) sai da conta e os outros pesos são proporcionais. Requisito obrigatório claramente **não atendido** limita o score a **40**; sem informação vira "ponto a confirmar", sem teto. Pesos e versão gravados em cada análise. |
| D-50 | **Arquitetura do processamento** (Fase 7): o painel não chama o serviço Python. Pedidos de análise entram numa fila no banco (`ai_jobs`), pela função `request_ai_analysis` (confere quem pede) ou automaticamente (currículo novo, candidato adicionado a vaga). O serviço FastAPI é um trabalhador que retira pedidos da fila, lê o arquivo, chama a IA e grava o resultado com a chave de serviço (D-04), que fica só nele. Falhas temporárias são repetidas até 3 vezes; o erro fica visível e pode ser reprocessado. |
| D-51 | **n8n em desenvolvimento** (Fase 8, recomendação aceita em 2026-12-13): versão gratuita instalada por conta própria (uso interno), rodando no computador do responsável. Hospedagem e custo em produção continuam em P-07 (Fase 10). O n8n só recebe e repassa ao serviço de processamento (`POST /recebimentos`, com token compartilhado); nunca grava no banco (D-04). |
| D-52 | **Caixa de e-mail de teste** (idem): conta Gmail nova, criada pelo responsável só para testes, lida pelo n8n (IMAP com senha de app, guardada no n8n, nunca no chat ou no repositório). Recebe só currículos fictícios e não é divulgada. O e-mail oficial da rede entra depois de P-05. |
| D-53 | **Currículo recebido vira candidato** (resolve o restante de P-04 para os canais automáticos; idem): o currículo chega sem candidato e é lido pela IA; a identificação é pelo e-mail escrito no currículo e, sem ele, pelo e-mail do remetente. E-mail já cadastrado: o currículo vai para esse candidato e passa a ser o vigente (o anterior fica no histórico; dados centrais não são alterados, D-40). E-mail novo: cria o candidato com a região lida pela IA (liberação pela região, D-42). Arquivo idêntico a um já recebido: registrado como duplicado e descartado, sem nova leitura. Telefone igual ao de outro candidato: só alerta (D-41). Sem nome, e-mail e telefone legíveis: erro para revisão manual. Mensagem sem anexo ou formato não aceito: "sem documento" ou "rejeitado", para revisão manual (D-07). |
| D-54 | **Alertas de falha no painel** (idem): tela "Recebimentos" só do admin geral, com o que chegou, o que falhou e o que precisa de atenção (reprocessar ou marcar como resolvido), e aviso na visão geral. Alerta por e-mail depende de SMTP próprio (P-11). |
| D-55 | **Movimentação no funil** (Fase 9, aceito em 2026-12-14): RH e responsável movem as candidaturas da própria unidade; admin geral, de qualquer unidade. Botão "Mover para…" (sem arrastar). Ir para uma etapa de resultado **reprovado** ou **desistente** exige motivo curto, gravado no histórico. Aprovar não encerra a vaga (D-46). Vaga encerrada congela as etapas; pausada ainda permite mover. Voltar etapa é permitido e fica no histórico. Regras no banco. |
| D-56 | **Etapas configuráveis** (Fase 9, aceito em 2026-12-14; detalha D-23): admin geral renomeia, reordena e desativa as globais; o resultado de uma etapa não muda depois de criada e sempre sobra ao menos uma etapa ativa de cada resultado. Etapas extras por unidade: só o responsável da unidade e o admin geral criam, sempre "em andamento", sem repetir o nome de uma global. Etapas não são apagadas, só desativadas. |
| D-57 | **Indicadores** (resolve P-10, aceito em 2026-12-14): por unidade e consolidados, só com dados do sistema: vagas por situação e motivo de encerramento; candidaturas por etapa (funil); conversão entre etapas; tempo médio para preencher; tempo médio em cada etapa; aprovados, reprovados e desistentes com motivos; entrevistas marcadas e realizadas; origem dos currículos (consolidado); candidatos disponíveis por região. Sem metas e sem comparação entre pessoas. Calculados no banco, sob RLS. |
| D-58 | **Exportações** (Fase 9, aceito em 2026-12-14; depende de P-05): nenhuma exportação de dados pessoais de candidatos até P-05. Ficam a impressão/PDF dos relatórios e o CSV de indicadores, só com números. Entrevistas: registro de data, entrevistador, situação e resumo, sem agendamento automático (D-17). Avaliação da candidatura: nota de 1 a 5 com comentário. |
| D-63 | **Candidato em processo continua visível** (Fase 10, ponto R-1 do checklist; recomendação aceita em 2026-12-14): se o admin geral retira um candidato de uma unidade, a unidade continua vendo a ficha e o currículo enquanto houver candidatura dele em andamento nela (etapa "em andamento" numa vaga não encerrada). Terminado o processo, volta a valer só a disponibilização (D-42). Novas candidaturas continuam exigindo que o candidato esteja disponível para a unidade. |
| D-64 | **Vagas encerradas nos indicadores** (Fase 10, pontos R-2 e R-3; recomendação aceita em 2026-12-14): "agora em cada etapa" e "entrevistas marcadas" contam só vagas não encerradas. Candidaturas que ficaram em andamento e entrevistas que ficaram marcadas em vagas encerradas aparecem à parte, na tela e no CSV. Nada muda nos dados: a vaga encerrada continua congelada (D-55). |
| D-59 | **Ambiente de demonstração** (Fase 10, Parte B; aceito em 2026-12-14): site na Vercel ligado a um projeto Supabase próprio (`superrh-demo`, São Paulo), só com dados fictícios. O `superrh-dev` continua sendo o de desenvolvimento e testes. |
| D-60 | **IA e e-mail na demonstração** (idem): sem serviço Python e sem n8n hospedados (P-07). As análises vêm prontas, geradas com dados fictícios; pedir uma análise nova avisa que o processamento está desligado na demonstração. |
| D-61 | **Produção real preparada, não ligada** (idem): roteiro de entrada em produção (`superrh-prod`) documentado; só é executado depois de P-05, P-07 e P-11. |
| D-62 | **Acesso à demonstração** (idem; detalhado por D-65): usuários fictícios próprios da demonstração, restaurados automaticamente. |
| D-65 | **Demonstração aberta ao público do portfólio** (aceito em 2026-12-14): entrada sem senha por perfil (admin geral, responsável, RH); aviso fixo de demonstração com dados fictícios, deixando claro que é um projeto real, construído do zero. Modo demonstração com bloqueios **no banco**: envio de currículos, cadastro de candidatos, convites, desativação de usuários e mudança de conta. O resto do recrutamento fica liberado, e a demonstração é restaurada diariamente ao estado original. |
| D-66 | **Identificação pública** (aceito em 2026-12-14): na demonstração e em tudo o que for público, o cliente aparece só como "uma rede de supermercados do DF", sem o nome, até o cliente autorizar. P-08: repositório público (ver o registro da Fase 10 sobre o que vai para o repositório público). Repositório público = cópia separada, com um único commit, gerada por `scripts/exportar-publico.mjs` (sem histórico, sem `SUPER RH INTELLIGENCE.md`, `DEVELOPMENT_LOG.md` e `.claude/`, com nomes genéricos); o repositório de desenvolvimento continua privado (opção "a", 2026-12-14). |
| D-67 | **Chave secreta na demonstração** (amplia D-24 só no `superrh-demo`; autorizado em 2026-12-14: "faça o que for melhor"): além dos convites, a chave secreta é usada no servidor para (1) a entrada sem senha nas contas fictícias da demonstração (link de acesso gerado e validado no servidor, sem e-mail) e (2) a restauração diária. As duas só funcionam com o modo demonstração ligado no site **e** marcado no banco. Em desenvolvimento e produção, D-24 continua como está. |
| D-68 | **WhatsApp com resposta automática e formulário de envio** (autorizado pelo responsável em 2026-12-16; altera os canais da seção 5 e o papel do n8n no WhatsApp): o sistema **não lê o WhatsApp**. A resposta automática do WhatsApp Business (configurada no aplicativo) envia o link da página pública `/enviar-curriculo`. O candidato informa nome, telefone (WhatsApp) e região, anexa o currículo (PDF, DOCX, JPG ou PNG, até 4 MB; fotos são reduzidas no celular) e marca o consentimento. O servidor confere o arquivo pelo conteúdo e envia um e-mail para a **mesma caixa de currículos, pela mesma conta Gmail** (SMTP com senha de app, só no servidor), com um bloco de dados padronizado no corpo. O n8n lê o e-mail como qualquer outro; o serviço reconhece o bloco, guarda os dados em `inbound_messages.form_data` e, na ligação ao candidato, nome, telefone e região do formulário valem mais que a leitura da IA, e o remetente (a própria caixa) nunca vira e-mail do candidato. Desligado por padrão (`FORMULARIO_CURRICULO_ATIVO`); na demonstração, o envio fica desligado. Uso com dados reais depende de P-05 (aviso de privacidade provisório, versão `provisorio-1`). Remove a necessidade de provedor de WhatsApp em P-07. |

> Não há D-10, D-14, D-15 nem D-16: esses itens da validação ficaram pendentes.

### 14.1.1 Decisões técnicas da Fase 1 (aprovadas em 2026-12-12)

| ID | Decisão |
|---|---|
| T-01 | O site não é indexado por buscadores (`robots: noindex, nofollow`), por ser um sistema interno. |
| T-02 | Identidade visual provisória da Fase 1, substituída pela identidade definitiva de D-34 na Fase 4. |
| T-03 | Estrutura de pastas: `app/` (rotas), `components/` (interface compartilhada), `lib/` (configuração e utilitários), `backend/` e `supabase/` reservados. |
| T-04 | Repositório com quebras de linha LF (`.gitattributes`) e verificação de tipos por `npm run typecheck`. |

### 14.2 Decisões pendentes

| ID | Tema | Bloqueia |
|---|---|---|
| ~~P-01~~ | ~~Provedor de armazenamento dos originais~~ — **resolvida por D-39** (Supabase Storage), aceita ao autorizar a Fase 5 | — |
| ~~P-02~~ | ~~Quem pode corrigir e editar o cadastro central~~ — **resolvida por D-40** (só o admin geral). Revisão humana dos dados extraídos pela IA: retomar na Fase 7 | Fase 7 |
| ~~P-04~~ | ~~Duplicidade e currículo substituído~~ — **resolvida por D-41** (envio manual) **e D-53** (canais automáticos) | — |
| P-05 | LGPD: base legal, aviso ao candidato, retenção, pedidos de exclusão, transferência internacional e minimização | Entrada de dados reais; Fase 8; Fase 10 |
| ~~P-06~~ | ~~Regra de disponibilização~~ — **resolvida por D-42** (automática pela região), aceita ao autorizar a Fase 5 | — |
| P-07 | Fornecedores e custos: modelo de IA de produção, hospedagem da FastAPI e do n8n, provedor de WhatsApp, orçamento mensal. Em desenvolvimento: Gemini gratuito (D-47) | Fases 8 e 10 |
| P-08 | Visibilidade do repositório e forma de exibição no portfólio | Publicação do repositório |
| ~~P-09~~ | ~~Ferramentas de teste unitário e ponta a ponta~~ — **resolvida por D-35** (Vitest + Playwright), aceita pelo responsável ao aprovar a Fase 4 | — |
| ~~P-10~~ | ~~Definição dos indicadores (KPIs) por unidade e consolidados~~ — **resolvida por D-57**, aceita em 2026-12-14 | — |
| P-11 | Provedor de SMTP próprio para os e-mails de convite e senha (ex.: Brevo, Resend, Amazon SES): custo, domínio remetente e textos em português | Antes de convidar pessoas fora da equipe do Supabase; Fase 10 |
