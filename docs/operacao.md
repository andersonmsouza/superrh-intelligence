# Manual de operação — SuperRH Intelligence

> Para quem mantém o sistema. Estado em 2026-12-14: só o ambiente de desenvolvimento (`superrh-dev`), com dados fictícios.
> Produção e demonstração publicada: Fase 10, Parte B. Pendências que afetam a operação: P-05 (LGPD), P-07 (fornecedores e custos), P-11 (e-mail próprio).

## 1. Peças do sistema

| Peça | Onde roda hoje | Para que serve | Como ligar |
|---|---|---|---|
| Painel (Next.js) | Computador do responsável | Tudo o que as pessoas usam | `npm run dev` → http://localhost:3000 |
| Banco, login e arquivos (Supabase `superrh-dev`) | Nuvem, São Paulo | Dados, RLS, currículos (bucket privado `curriculos`) | Sempre ligado |
| Serviço de processamento (Python) | Computador do responsável | Leitura dos currículos e comparação com vagas pela IA; recebe o que o n8n entrega | `npm run ia:servico` → http://127.0.0.1:8000/saude |
| n8n | Computador do responsável (Node 24 em `~/.superrh-tools`) | Lê a caixa de e-mail de teste e entrega ao serviço | `npm run n8n` → http://localhost:5678 |

Sem o serviço de processamento, o painel funciona normalmente. Os pedidos de análise ficam na fila ("Na fila da IA") e são processados quando ele é ligado de novo.

## 2. Configuração (arquivos que nunca vão para o git)

| Arquivo | Conteúdo | Modelo |
|---|---|---|
| `.env.local` | URL do Supabase, chave publishable, chave secreta (só convites e desativação), URL do site | `.env.example` |
| `backend/.env` | Chave do fornecedor de IA, token do recebimento | `backend/.env.example` |
| `.env.demo.local` | E-mails e senhas dos usuários fictícios | gerado por `npm run demo:criar` |

Regras: nada secreto com o prefixo `NEXT_PUBLIC_`. A senha de app do Gmail fica só na credencial do n8n.

## 3. Tarefas do dia a dia

### Pessoas
- **Convidar:** Usuários → Convidar. O admin geral convida para qualquer unidade; o responsável, só RH para a própria unidade. O convite chega por e-mail e a pessoa define a senha.
  - Hoje o e-mail sai pelo serviço padrão do Supabase, que só entrega para membros da equipe do projeto e tem limite baixo (P-11).
- **Desativar:** Usuários → Desativar. O acesso aos dados é cortado na hora (RLS) e o login fica bloqueado. Nada é apagado: entrevistas e históricos continuam mostrando o nome.
- **Esqueceu a senha:** "Esqueci minha senha" na tela de entrada.

### Recrutamento
- **Etapas do funil:** Vagas → Etapas. Etapas não são apagadas, só desativadas (D-56).
- **Indicadores:** menu Indicadores. O CSV só tem números (D-58); a exportação de dados pessoais aguarda P-05.

### Recebimento automático
- **Acompanhar:** Recebimentos (admin geral), com o que chegou, o que falhou e o que precisa de atenção.
- **Falhou:** ligue o serviço e use "Reprocessar"; se não houver o que fazer, "Marcar como resolvido".

## 4. Quando algo dá errado

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| Análises paradas em "Na fila da IA" | Serviço desligado ou sem chave de IA | `npm run ia:servico`; conferir `/saude`; conferir `GEMINI_API_KEY` em `backend/.env` |
| E-mails não viram currículos | n8n desligado, senha de app inválida ou serviço desligado | `npm run n8n`; ver as execuções no n8n; testar a senha com `cd backend && uv run python -m ferramentas.testar_imap` |
| Convite não chega | Limite ou restrição do e-mail padrão do Supabase | Aguardar ou configurar SMTP próprio (P-11) |
| `git` falha com "unable to write new index file" | OneDrive segurando `.git/index` | Pausar a sincronização do OneDrive e repetir |
| Build falha com arquivos em uso | OneDrive ou servidor ligado usando `.next` | Parar o `next start`; apagar `.next\server` e `.next\static`; repetir |
| Pessoa diz que não vê um candidato | Candidato não disponibilizado para a unidade (região, D-42) | Admin geral: ficha do candidato → Disponibilidade |

## 5. Mudanças no banco

- Toda mudança é uma migration nova em `supabase/migrations/`. **Nunca editar migrations já aplicadas.**
- Criar: `SUPABASE_YES=1 npx supabase migration new <nome>`.
- Aplicar: `SUPABASE_YES=1 npx supabase db push --remote <ref>`.
- Atualizar os tipos: `SUPABASE_YES=1 npm run db:types`.
- **Nunca** usar `db reset` no projeto hospedado.
- Lista comentada das migrations: `supabase/README.md`.

## 6. Verificações antes de publicar qualquer mudança

```bash
npm run lint
npm run typecheck
npm run test:unit
npm run test:db        # pgTAP no superrh-dev
npm run test:auth      # login e convites
npm run test:ia        # serviço Python
npm run test:e2e       # build de produção + telas (pare o next start que estiver na porta 3100)
```

Antes do `test:e2e` no Windows, apague `.next\server` e `.next\static`.

## 7. Dados fictícios

- Criar: `npm run demo:criar`. Gera os usuários e grava as senhas novas em `.env.demo.local`.
- Limpar: `npm run demo:limpar`. Apaga só o que termina em "(Fictício)" ou usa os e-mails `superrh.demo.ficticio.*`.
- Os testes de telas criam e apagam seus próprios dados (prefixo "Teste E2E").

## 8. Cópias de segurança

- O que garante a cópia é o plano do Supabase. Confira no painel em **Database → Backups** o que o plano do projeto oferece. No plano gratuito não há restauração para um ponto no tempo.
- **Antes da produção** (Parte B, P-07): definir o plano e a rotina de cópia, e testar uma restauração.
- Os arquivos de currículo ficam no Storage e não entram na cópia do banco. A rotina precisa cobrir os dois.

## 9. Segurança (lembretes)

- Isolamento entre unidades no banco (RLS). Se a interface esconder algo, isso não é proteção.
- Chave secreta do Supabase: só no servidor, só em convites e desativação (D-24).
- Sem dados reais de candidatos até P-05 ser decidida.
- Checklist de segurança e acessos: `docs/checklist-fase-10.md`.

## 10. Demonstração pública (D-59 a D-67)

O mesmo código, com dois interruptores, vira a demonstração aberta ao público do portfólio:

| Onde | O quê |
|---|---|
| Site (Vercel) | `NEXT_PUBLIC_SUPERRH_DEMO=1`: textos de demonstração, entrada sem senha por perfil e avisos nas ações bloqueadas |
| Banco (`superrh-demo`) | `insert into private.settings (key, value) values ('modo_demonstracao', 'sim');` ativa os bloqueios e permite a restauração |

Os dois são necessários. O site sozinho não consegue restaurar nem entrar sem senha, e um banco sem a marcação recusa a restauração. Por isso o `superrh-dev` e a produção nunca podem ser apagados pela demonstração.

- **Bloqueado para os visitantes (no banco):** cadastro e edição de candidatos, envio de currículos, gestão de usuários, unidades, regiões, cargos e etapas padrão. A IA fica desligada, e um pedido de análise aparece como erro, com aviso.
- **Liberado:** vagas, funil, entrevistas, avaliações, observações, etapas extras das unidades, indicadores e relatórios.
- **Restauração:** todo dia às 6h (horário de Brasília). A Vercel chama `/api/demo/restaurar` com o `CRON_SECRET`; a rota apaga os dados de recrutamento e grava de novo o conjunto fictício de `lib/demo/dataset.ts`. Na primeira entrada, se as contas fictícias ainda não existirem, a restauração roda sozinha.
- **Entrada sem senha:** o servidor gera o link de acesso da conta fictícia e o valida na hora. Nenhum e-mail é enviado.
- **Testar mudanças no conjunto ou nos bloqueios:** `npm run test:unit` e `SUPABASE_YES=1 npm run test:demo`.
