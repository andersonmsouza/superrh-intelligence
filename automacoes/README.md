# automacoes/ — recebimento automático (Fase 8)

O **n8n** lê a caixa de e-mail e entrega cada mensagem ao serviço de processamento
(`backend/`), em `POST /recebimentos/json`. Ele só recebe e repassa (D-04, D-51): quem
confere os arquivos, guarda o original, registra e põe na fila da IA é o serviço.

```
Gmail de teste → n8n (IMAP) → POST /recebimentos/json → Storage (entrada/) + banco → fila da IA
             → leitura → candidato novo ou existente (D-53) → painel ("Recebimentos", D-54)
```

**Só currículos fictícios** até a LGPD (P-05) ser decidida. A caixa de teste não é divulgada (D-52).

## Arquivos

| Arquivo | O que é |
|---|---|
| `n8n/recebimento-email.json` | Fluxo para importar no n8n: IMAP → montar envio → entregar ao SuperRH |
| `n8n/montar-envio.js` | A transformação do e-mail no envio (testada em `tests/unit/n8n.test.ts`) |
| `iniciar-n8n.mjs` | Liga o n8n com o Node 24 portátil (`npm run n8n`) |
| `n8n/gerar-fluxo.mjs` | Gera o `.json` a partir do `.js` (`npm run n8n:gerar-fluxo`). Não edite o `.json` à mão |

## Configuração (uma vez)

1. **Conta de teste (responsável):** criar uma conta Gmail nova só para testes. Ativar a verificação
   em duas etapas e criar uma **senha de app** (Conta Google → Segurança → Senhas de app).
   A senha de app vai só na credencial do n8n: nunca no chat, no código ou no repositório.
2. **n8n no computador.** O n8n 2.x ainda não instala no Node 26 (o conector Kafka dele não tem binário
   para essa versão), então ele roda num **Node 24 portátil**, fora do projeto e do OneDrive, sem mudar o Node
   do sistema. Uma vez, no Git Bash:
   ```bash
   D=~/.superrh-tools; mkdir -p $D/n8n && cd $D
   curl -LO https://nodejs.org/dist/v24.24.0/node-v24.24.0-win-x64.zip   # conferir com SHASUMS256.txt
   unzip -q node-v24.24.0-win-x64.zip && mv node-v24.24.0-win-x64 node24 && rm node-v24.24.0-win-x64.zip
   cd n8n && PATH="$D/node24:$PATH" npm install n8n@2.50.11
   ```
   Depois, sempre: `npm run n8n` (na raiz do projeto) e abrir `http://localhost:5678`. Na primeira vez, criar
   o usuário local do n8n (fica só neste computador). Estatísticas de uso do n8n ficam desligadas.
3. **Credenciais no n8n** (menu Credentials), com estes nomes exatos:
   - `Gmail de teste do SuperRH` (tipo IMAP): host `imap.gmail.com`, porta `993`, SSL ligado,
     usuário = e-mail de teste, senha = senha de app.
   - `SuperRH recebimento` (tipo Header Auth): nome `Authorization`, valor `Bearer ` seguido do
     `RECEBIMENTO_TOKEN` de `backend/.env`.
4. **Importar o fluxo:** Workflows → Import from File → `automacoes/n8n/recebimento-email.json`.
   Conferir as credenciais nos nós e **ativar** o fluxo.
5. **Ligar o serviço:** `npm run ia:servico` (porta 8000). Sem chave de IA ele recebe e guarda;
   a leitura espera na fila.

## Uso e testes

- Enviar um e-mail com um currículo **fictício** para a conta de teste. Em até um minuto ele aparece
  em **Painel → Recebimentos** (admin geral).
- Sem o n8n: `npm run recebimento:simular` (ou `-- --sem-anexo`) faz o papel do n8n com um currículo fictício.
- Para ter um PDF fictício para anexar: `cd backend && uv run python -m ferramentas.simular_email --salvar curriculo.pdf`.
- O fluxo marca o e-mail como lido ao buscá-lo. Se a entrega falhar 3 vezes, a execução aparece com
  erro no n8n (Executions); para reenviar, marque o e-mail como não lido no Gmail. Reenvios da
  mesma mensagem não duplicam nada (identificador da mensagem).
- Imagens menores que 20 KB (logotipos e assinaturas de e-mail) são ignoradas.

## WhatsApp e formulário de envio (D-68)

O sistema **não lê o WhatsApp**. A resposta automática do WhatsApp Business envia o link da página
`/enviar-curriculo`; o envio chega por e-mail a esta mesma caixa e segue o fluxo acima. O serviço reconhece
o bloco "--- SuperRH: dados do formulário ---" no corpo do e-mail e usa nome, telefone e região informados.

1. **Fluxo do n8n:** reimportar `n8n/recebimento-email.json` (agora ele repassa o corpo do e-mail, campo `texto`).
2. **Envio pelo site** (no `.env.local` do site; no Gmail, a mesma conta, com outra senha de app ou a mesma):
   `FORMULARIO_CURRICULO_ATIVO=1`, `CURRICULOS_EMAIL=<a caixa>`, `CURRICULOS_EMAIL_SENHA_APP=<senha de app>`.
   Só currículos fictícios até P-05.
3. **WhatsApp Business** (no aplicativo do celular): Ferramentas comerciais → Mensagem de saudação (e, se quiser,
   Mensagem de ausência), com um texto como:
   > Olá! Para enviar seu currículo, acesse: https://ENDERECO-DO-SITE/enviar-curriculo
