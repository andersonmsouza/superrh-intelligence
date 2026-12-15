# SuperRH Intelligence
[🇺🇸 English version](README.md)

Plataforma de recrutamento da rede cliente (Distrito Federal): banco de talentos centralizado, vagas e processos seletivos por unidade e análise de currículos com apoio de inteligência artificial. A decisão final é sempre humana.

> **Estado:** Fases 1 a 9 concluídas; Fase 10 (testes finais e publicação) em andamento. Só dados fictícios até a decisão sobre a LGPD (P-05). Ver `TASKS.md`.

> **Cópia pública.** Este repositório é a versão pública de um projeto real. O histórico de desenvolvimento e os documentos internos ficam no repositório privado, e o cliente não é identificado. Todos os dados de exemplo são fictícios.

## Documentação

| Documento | Conteúdo |
|---|---|
| [`PROJECT_CONTEXT.md`](PROJECT_CONTEXT.md) | Fonte única de verdade: requisitos, regras de negócio, arquitetura, decisões e pendências |
| [`TASKS.md`](TASKS.md) | As dez fases, o estado de cada tarefa e a próxima atividade autorizada |
| [`DEVELOPMENT_LOG.md`](DEVELOPMENT_LOG.md) | Histórico cronológico do desenvolvimento |
| [`docs/operacao.md`](docs/operacao.md) | Manual de operação: como ligar, configurar, resolver problemas e manter |
| [`docs/checklist-fase-10.md`](docs/checklist-fase-10.md) | Checklist de inconsistências, acessos por perfil e segurança |
| [`supabase/README.md`](supabase/README.md) | Migrations, regras do banco e testes pgTAP |
| [`backend/README.md`](backend/README.md) | Serviço de processamento e IA |
| [`automacoes/README.md`](automacoes/README.md) | n8n e recebimento automático |
| [`CLAUDE.md`](CLAUDE.md) | Regras para o assistente de desenvolvimento (Claude Code) |

## Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS 4. Hospedagem na Vercel.
- **Banco, autenticação e arquivos:** Supabase (Auth, PostgreSQL com Row Level Security, Storage), em São Paulo.
- **Processamento e IA:** Python + FastAPI (`backend/`, com uv). Fornecedor de IA trocável; em desenvolvimento, Gemini gratuito (D-47).
- **Automação:** n8n (e-mail hoje; WhatsApp depende de P-07).
- **Testes:** Vitest, Playwright, pgTAP e pytest.

## Estrutura

```
app/          rotas do painel, login e convites (App Router)
components/   componentes de interface
lib/          regras, consultas e acesso ao Supabase
backend/      serviço Python/FastAPI: leitura de currículos, IA e recebimento
automacoes/   n8n (fluxo e inicialização)
supabase/     migrations e testes pgTAP
scripts/      dados fictícios e utilitários de teste
tests/        testes unitários (unit/) e de telas (e2e/)
docs/         operação e checklists
```

## Como rodar localmente

Requisitos: Node.js 20.9 ou superior e npm.

```bash
npm install
cp .env.example .env.local   # ajuste os valores se necessário
npm run dev                  # http://localhost:3000
```

## Verificações

```bash
npm run lint        # ESLint
npm run typecheck   # tipos de rotas + TypeScript
npm run test:unit   # Vitest
npm run test:db     # pgTAP no superrh-dev
npm run test:auth   # login e convites
npm run test:ia     # serviço Python
npm run test:e2e    # build de produção + Playwright
```

Detalhes e solução de problemas: `docs/operacao.md`.

## Segurança

- Nunca commite `.env.local` ou qualquer arquivo com segredos.
- Variáveis `NEXT_PUBLIC_*` são enviadas ao navegador: nunca coloque segredos nelas.
- Nenhum dado real de candidato pode ser usado em desenvolvimento, testes ou demonstrações.
