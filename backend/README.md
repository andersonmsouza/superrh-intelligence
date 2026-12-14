# backend/ — serviço de processamento (Fases 7 e 8)

Python + FastAPI. **Somente** processamento de currículos e IA (D-04): lê PDF, DOCX e imagens,
chama o modelo de IA com saída estruturada, valida e grava os resultados.

## Como funciona (D-50)

O painel não chama este serviço. Pedidos de análise entram numa fila no banco (`ai_jobs`):

- automaticamente, quando um currículo vigente é armazenado (leitura) ou um candidato é adicionado a uma vaga (comparação);
- pelos botões "Ler o currículo" e "Comparar com a vaga", via `request_ai_analysis` (o banco confere quem pede).

O serviço retira os pedidos (`claim_ai_job`, só com a chave de serviço), lê o arquivo, chama a IA e grava em
`ai_analyses` com fornecedor, modelo, versão do prompt e, na comparação, versão e pesos do score (D-49).
Falhas temporárias são repetidas até 3 vezes; depois, o erro aparece no painel com o botão para reprocessar.

## Recebimento automático (Fase 8, D-51 a D-54)

O n8n (`automacoes/`) entrega cada e-mail em `POST /recebimentos/json` (ou `POST /recebimentos` em
multipart), com `Authorization: Bearer <RECEBIMENTO_TOKEN>`. O serviço:

1. confere cada anexo pelo conteúdo (PDF, DOCX, JPG, PNG; até 10 MB; imagens menores que 20 KB são ignoradas);
2. guarda o original no Storage (`entrada/`) **antes** de registrar (`register_inbound_resume`);
3. arquivo idêntico a um já recebido é descartado; sem anexo ou formato não aceito fica para revisão;
4. a leitura entra na fila; depois dela, `link_inbound_resume` liga ao candidato pelo e-mail do currículo
   ou do remetente (cria o candidato se for novo) e o arquivo vai para a pasta do candidato.

Reenvios da mesma mensagem não duplicam nada. Sem chave de IA o serviço liga mesmo assim: recebe e guarda,
e a leitura espera na fila (`/saude` mostra `"ia": "indisponível: ..."`).

## Fornecedores de IA (D-47)

`IA_PROVEDOR=gemini` (padrão em desenvolvimento, camada gratuita) ou `IA_PROVEDOR=claude`.
Na camada gratuita do Gemini o Google pode usar o conteúdo enviado: **só dados fictícios**.

## Comandos (na raiz do projeto)

| Comando | O que faz |
|---|---|
| `npm run ia:servico` | Liga o serviço em `http://127.0.0.1:8000` (consulta a fila a cada 3 s; `/saude` mostra o estado) |
| `npm run ia:processar` | Processa a fila até esvaziar e termina (sem servidor) |
| `npm run recebimento:simular` | Faz o papel do n8n: entrega um e-mail fictício ao serviço ligado (`-- --sem-anexo` para mensagem sem anexo) |
| `npm run test:ia` | Testes do serviço (sem rede e sem IA: fornecedor de mentira) |
| `npm run test:ia:integracao` | Teste com o `superrh-dev` e um candidato fictício criado e apagado pelo teste |

Configuração: copie `backend/.env.example` para `backend/.env` e preencha a chave do fornecedor.
A URL e a chave secreta do Supabase vêm do `.env.local` da raiz.

## Estrutura

- `superrh/leitura.py`: PDF com texto e DOCX viram texto; PDF escaneado e imagens vão como arquivo (a IA faz o OCR).
- `superrh/esquemas.py`: formatos de saída (extração com nível de confiança; comparação por critério).
- `superrh/prompts.py`: prompts versionados (`extracao-v1`, `compatibilidade-v1`), com as regras de IA responsável.
- `superrh/pontuacao.py`: score v1 calculado pelo código (pesos, teto de 40, escolaridade, tempo de experiência).
- `superrh/provedores/`: Gemini, Claude e o fornecedor de mentira dos testes.
- `superrh/recebimento.py`: recebimento das mensagens (Fase 8).
- `superrh/trabalhador.py`: processa a fila e liga o currículo recebido ao candidato. `superrh/app.py`: servidor, `/saude` e `/recebimentos`.
- `ferramentas/simular_email.py`: simulador do n8n.
