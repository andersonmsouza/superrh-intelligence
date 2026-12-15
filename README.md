# SuperRH Intelligence

**AI-assisted recruiting platform** · [Live demo](https://superrh-intelligence-flame.vercel.app) · [🇧🇷 Versão em português](README.pt-BR.md)

Recruiting platform for a client's store network in the Federal District, Brazil: a central talent pool, job openings and hiring processes per store, and résumé analysis supported by artificial intelligence. **The final decision is always made by a human.**

**Status:** Phases 1 to 9 complete; Phase 10 (final testing and release) in progress. Only fictitious data is used until the LGPD (Brazil's data protection law) decision is made (P-05). See [TASKS.md](TASKS.md).

> **Public copy.** This repository is the public version of a real project. The development history and internal documents are kept in a private repository, and the client is not identified. All sample data is fictitious.

## Documentation

The project documents are written in Portuguese.

| Document | Contents |
|---|---|
| [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) | Single source of truth: requirements, business rules, architecture, decisions and open items |
| [TASKS.md](TASKS.md) | The ten phases, the status of each task and the next authorized activity |
| [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md) | Chronological development history |
| [docs/operacao.md](docs/operacao.md) | Operations manual: how to start, configure, troubleshoot and maintain |
| [docs/checklist-fase-10.md](docs/checklist-fase-10.md) | Checklist of inconsistencies, access by user role and security |
| [supabase/README.md](supabase/README.md) | Migrations, database rules and pgTAP tests |
| [backend/README.md](backend/README.md) | Processing and AI service |
| [automacoes/README.md](automacoes/README.md) | n8n and automatic intake |
| [CLAUDE.md](CLAUDE.md) | Rules for the development assistant (Claude Code) |

## Stack

- **Frontend:** Next.js 16 (App Router), React 19, strict TypeScript, Tailwind CSS 4. Hosted on Vercel.
- **Database, authentication and files:** Supabase (Auth, PostgreSQL with Row Level Security, Storage), in São Paulo.
- **Processing and AI:** Python + FastAPI (`backend/`, with uv). Swappable AI provider; free Gemini during development (D-47).
- **Automation:** n8n (email today; WhatsApp depends on P-07).
- **Testing:** Vitest, Playwright, pgTAP and pytest.

## Structure

```
app/          dashboard, login and invitation routes (App Router)
components/   UI components
lib/          rules, queries and Supabase access
backend/      Python/FastAPI service: résumé parsing, AI and intake
automacoes/   n8n (workflow and startup)
supabase/     migrations and pgTAP tests
scripts/      fictitious data and test utilities
tests/        unit tests (unit/) and UI tests (e2e/)
docs/         operations and checklists
```

## Running locally

Requirements: Node.js 20.9 or later and npm.

```bash
npm install
cp .env.example .env.local   # adjust the values if needed
npm run dev                  # http://localhost:3000
```

## Checks

```bash
npm run lint        # ESLint
npm run typecheck   # route types + TypeScript
npm run test:unit   # Vitest
npm run test:db     # pgTAP on superrh-dev
npm run test:auth   # login and invitations
npm run test:ia     # Python service
npm run test:e2e    # production build + Playwright
```

Details and troubleshooting: [docs/operacao.md](docs/operacao.md).

## Security

- Never commit `.env.local` or any file containing secrets.
- `NEXT_PUBLIC_*` variables are sent to the browser: never put secrets in them.
- No real candidate data may be used in development, testing or demos.
