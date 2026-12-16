# supabase/ — banco de dados

Configuração do Supabase (CLI 3.6, fixado em `package.json`) e migrations versionadas do PostgreSQL.

## Conteúdo

| Caminho | O que é |
|---|---|
| `config.jsonc` | Configuração do Supabase **local**. Cadastro público desligado: acesso só por convite (D-11) |
| `migrations/` | Schema versionado, aplicado em ordem |
| `tests/` | Testes pgTAP de isolamento, permissões, convites, banco de talentos, vagas, IA, recebimento automático e recrutamento (RLS e Storage), com dados fictícios |

### Migrations

1. `…_organizacao_e_acesso.sql`: unidades, regiões, mapeamento região → unidade, perfis e funções de autorização (schema `private`).
2. `…_candidatos_e_documentos.sql`: banco de talentos, disponibilização por unidade, currículos e processamento.
3. `…_vagas_e_processos.sql`: vagas, etapas, candidaturas, histórico, entrevistas, observações e anotações.
4. `…_analises_ia_e_auditoria.sql`: análises de IA e auditoria imutável.
5. `…_unificar_politica_update_profiles.sql`: une as políticas de UPDATE de `profiles`, por recomendação do verificador do Supabase.
6. `…_convites_e_perfis.sql`: e-mail no perfil, criação de perfis pelo convite (D-30) e proibição de alterar o próprio perfil.
7. `…_nomes_das_unidades.sql`: nomes definitivos das seis unidades (Samambaia I, Samambaia II, Samambaia III, Ceilândia I, Ceilândia II, Recanto das Emas).
8. `…_banco_de_talentos.sql` (Fase 5): 35 regiões do DF com variações de escrita, classificação geográfica (`classify_region`), cadastro manual (`register_candidate`), liberação automática pela região (triggers), alerta de duplicidade por telefone, pesquisa sem acento (`search_text`), bucket privado `curriculos` com políticas do Storage e registro do currículo (`register_resume`). Decisões D-39 a D-42.
9. `…_gestao_de_vagas.sql` (Fase 6): cargos padronizados (`job_positions`), escolaridade e motivo de encerramento, novas colunas de vagas com UPDATE por coluna, trigger `validate_job` (ciclo da vaga, encerrada imutável, unidade fixa, cargo obrigatório ao abrir), preparo da candidatura (só em vaga aberta, etapa inicial, autor), proteção da remoção e `duplicate_job`. Decisões D-43 a D-46.
10. `…_ajustes_candidaturas.sql` (Fase 6): a proteção da remoção vale para usuários, não para a exclusão em cascata do candidato; o serviço interno informa o autor da candidatura.
11. `…_vaga_exclusao_em_cascata.sql` (Fase 6): apagar uma vaga original (serviço interno) solta as cópias sem esbarrar nas regras de edição.
12. `…_inteligencia_artificial.sql` (Fase 7): fila `ai_jobs` (um pedido ativo por alvo), perfil aprovado `candidate_profiles`, `request_ai_analysis` (confere quem pede), `claim_ai_job` (só o serviço de processamento), `approve_candidate_profile` (só admin geral) e gatilhos que põem na fila a leitura do currículo vigente e a comparação de cada nova candidatura. Decisões D-47 a D-50.
13. `…_recebimento_automatico.sql` (Fase 8): mensagens recebidas (`inbound_messages`, só o admin geral lê), ligação do currículo à mensagem, pendências resolvidas pelo admin geral, gatilho de leitura também para currículo recebido sem candidato, funções do serviço (`register_inbound_message`, `register_inbound_resume`, `link_inbound_resume`) e `resolve_inbound_attention`. Decisões D-51 a D-54.
14. `…_recebimento_corrige_ligacao.sql` (Fase 8): corrige um nome ambíguo dentro de `link_inbound_resume`.
15. `…_recebimento_duplicados_resolvidos.sql` (Fase 8): arquivo duplicado não vira pendência.
16. `…_recrutamento_e_indicadores.sql` (Fase 9): motivo no histórico de etapas e `move_application` (D-55), regras das etapas configuráveis (D-56), situação e entrevistador das entrevistas, avaliação com nota ligada à candidatura (D-58) e `recruitment_metrics`, os indicadores sob RLS (D-57).
17. `…_equipe_da_unidade.sql` (Fase 9): `unit_team`, nomes da equipe da unidade para quem tem acesso a ela (escolher o entrevistador, mostrar quem moveu).
18. `…_limpeza_de_candidaturas.sql` (Fase 9): a chave de serviço e as exclusões em cascata podem apagar candidaturas com histórico (limpeza de dados fictícios); as pessoas no painel continuam sem poder.
19. `…_etapa_desativada_nao_recebe.sql` (Fase 10): o banco recusa mover uma candidatura para uma etapa desativada (checklist, I-1).
20. `…_entrevistador_desativado.sql` (Fase 10): uma entrevista continua editável se o entrevistador foi desativado; a equipe só é conferida quando o entrevistador é escolhido ou trocado (checklist, I-2).
21. `…_processo_em_andamento.sql` (Fase 10): candidato retirado da unidade continua visível durante o processo em andamento (D-63); indicadores separam o que ficou parado em vagas encerradas (D-64).
22. `…_modo_demonstracao.sql` (Fase 10, D-65 a D-67): modo demonstração, **desligado em todo banco** até ser marcado em `private.settings` (só no `superrh-demo`). Bloqueios para quem usa o painel, IA desligada com aviso e `demo_restore`, a restauração diária. Teste: `SUPABASE_YES=1 npm run test:demo` (no `superrh-dev`, dentro de uma transação desfeita).
23. `…_demo_restauracao_safeupdate.sql` (Fase 10): a restauração passa a usar `where true` nas limpezas. A API do Supabase carrega a extensão pg-safeupdate, que recusa `DELETE` sem `WHERE`; isso só apareceu no site publicado. O `test:demo` agora confere a definição da função.
24. `…_recebimento_formulario.sql` (D-68): `inbound_messages.form_data`; `register_inbound_message` recebe os dados do formulário; `link_inbound_resume` usa nome, telefone e região informados e não usa o remetente como e-mail do candidato.
25. `…_regioes_do_formulario.sql` (D-68): regiões "26 de Setembro" e "Ponte Alta" (com "Ponte Alta do Gama"), que só existiam no desenvolvimento.

## Testes sem Docker

`supabase test db` exige Docker até com `--remote`. Por isso, `scripts/pgtap-remoto.mjs` converte cada teste pgTAP em um bloco `DO` que:

- executa as asserções (`is`, `ok`, `throws_ok`, `lives_ok`);
- termina **sempre** com erro proposital, para o PostgreSQL desfazer tudo o que o teste gravou.

O script nunca passa `--yes`: rodar no banco hospedado exige que o responsável exporte `SUPABASE_YES=1`.

## Regras do schema

- Papel e unidade do usuário vêm de `public.profiles`, nunca de `user_metadata`.
- Toda tabela tem RLS ativo. O papel `anon` (sem login) não tem acesso a nenhuma tabela.
- Dados internos de recrutamento carregam `unit_id`. O RH só acessa a própria unidade; o admin geral acessa todas.
- Candidatos e currículos entram pelo serviço de processamento (`service_role`) ou pelas funções `register_candidate` e `register_resume`, que conferem quem chama. O RH lê o que foi disponibilizado à sua unidade; só o admin geral corrige o cadastro central (D-40).
- Arquivos de currículo ficam no bucket privado `curriculos`: quem vê o candidato vê o arquivo, por URL assinada de curta duração (D-39).
- Vagas: a unidade e a vaga encerrada não mudam; a situação segue rascunho → aberta ⇄ pausada → encerrada (D-46). Candidaturas só em vaga aberta e para candidatos liberados à unidade.
- IA (D-50): o painel só pede análises (`request_ai_analysis`); quem processa é o serviço em `backend/`, com a chave de serviço. A fila e as análises seguem a mesma visibilidade do currículo ou da candidatura. O perfil aprovado só é gravado pelo admin geral.
- Recebimento automático (D-53): currículos chegam sem candidato, na pasta `entrada/` do bucket (só o serviço e o admin geral leem); depois da leitura são ligados ao candidato e movidos para a pasta dele.
- Recrutamento (D-55 a D-58): reprovar ou registrar desistência exige motivo; vaga encerrada congela etapas e entrevistas; etapas não são apagadas, só desativadas; indicadores são calculados no banco com a visibilidade de quem pergunta.
- `audit_logs` é imutável. Tabelas com dados pessoais registram só os nomes dos campos alterados.

## Comandos

```bash
SUPABASE_YES=1 npm run test:db     # testes pgTAP no superrh-dev, sem Docker (D-20); desfeitos ao final
npm run db:types                    # regenera lib/supabase/database.types.ts a partir do banco
npx supabase start                  # Supabase local, opcional (requer Docker Desktop)
npx supabase migration new <nome>   # cria uma nova migration (nunca criar o arquivo à mão)
```

Migration já aplicada no projeto remoto nunca é editada: cria-se uma nova. Envio ao projeto remoto (`db push`) somente com aprovação do responsável.
