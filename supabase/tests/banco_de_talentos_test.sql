-- =============================================================================
-- Testes da Fase 5 (banco de talentos) — SuperRH Intelligence
-- Executar: SUPABASE_YES=1 npm run test:db   (no superrh-dev, sem Docker, D-20)
-- Todos os usuários e dados abaixo são FICTÍCIOS e descartados no ROLLBACK.
--
-- Cenário:
--   Admin geral A0; RH R1 (U01); RH R2 (U02); RH R4 (U04); RH R6 (U06);
--   RH inativo RX (U01).
--   Regiões ligadas: Samambaia → U01 e U02; Ceilândia → U04 e U05.
--   Recanto das Emas fica sem unidade até o meio do teste.
-- =============================================================================
begin;
select plan(31);

-- -----------------------------------------------------------------------------
-- Dados fictícios (como postgres)
-- -----------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('00000000-0000-4000-a000-0000000005a0', 'f5.admin@teste.invalid'),
  ('00000000-0000-4000-a000-0000000005c1', 'f5.rh.u01@teste.invalid'),
  ('00000000-0000-4000-a000-0000000005c2', 'f5.rh.u02@teste.invalid'),
  ('00000000-0000-4000-a000-0000000005c4', 'f5.rh.u04@teste.invalid'),
  ('00000000-0000-4000-a000-0000000005c6', 'f5.rh.u06@teste.invalid'),
  ('00000000-0000-4000-a000-0000000005c9', 'f5.inativo@teste.invalid');

insert into public.profiles (id, email, full_name, role, unit_id, active) values
  ('00000000-0000-4000-a000-0000000005a0', 'f5.admin@teste.invalid', 'Admin F5 Teste', 'admin_geral', null, true),
  ('00000000-0000-4000-a000-0000000005c1', 'f5.rh.u01@teste.invalid', 'RH U01 F5 Teste', 'rh', (select id from public.units where code = '01'), true),
  ('00000000-0000-4000-a000-0000000005c2', 'f5.rh.u02@teste.invalid', 'RH U02 F5 Teste', 'rh', (select id from public.units where code = '02'), true),
  ('00000000-0000-4000-a000-0000000005c4', 'f5.rh.u04@teste.invalid', 'RH U04 F5 Teste', 'rh', (select id from public.units where code = '04'), true),
  ('00000000-0000-4000-a000-0000000005c6', 'f5.rh.u06@teste.invalid', 'RH U06 F5 Teste', 'rh', (select id from public.units where code = '06'), true),
  ('00000000-0000-4000-a000-0000000005c9', 'f5.inativo@teste.invalid', 'Inativo F5 Teste', 'rh', (select id from public.units where code = '01'), false);

-- Mapeamento do teste (independente do que existir no banco).
delete from public.unit_regions;
insert into public.unit_regions (unit_id, region_id)
select u.id, r.id from public.units u, public.regions r
where (u.code in ('01', '02') and r.name = 'Samambaia')
   or (u.code in ('04', '05') and r.name = 'Ceilândia');

-- -----------------------------------------------------------------------------
-- RH da U01 cadastra: região identificada libera para as unidades da região
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000005c1","role":"authenticated"}', true);
set local role authenticated;

select is(
  (select outcome || ':' || region_status from public.register_candidate('Candidata A F5 Teste', 'a.f5@teste.invalid', '(61) 99999-0501', 'Samambaia - DF', 'Repositora')),
  'created:identificada', 'R1 cadastra candidata com região identificada');

select is((select count(*)::int from public.candidates where email = 'a.f5@teste.invalid'), 1,
  'R1 vê a candidata que cadastrou');

select is(
  (select outcome from public.register_candidate('Outra Pessoa F5 Teste', 'A.F5@teste.invalid ', null, null, null)),
  'duplicate_visible', 'E-mail repetido (mesmo com maiúsculas e espaços) não cria outro cadastro');

select throws_ok(
  $$ insert into public.candidates (full_name, email) values ('Direto F5 Teste', 'direto.f5@teste.invalid') $$,
  '42501', null, 'RH não grava direto na tabela de candidatos');

select throws_ok(
  $$ insert into public.candidate_units (candidate_id, unit_id, source, made_available_by)
     select id, (select id from public.units where code = '06'), 'manual', '00000000-0000-4000-a000-0000000005c1'
     from public.candidates where email = 'a.f5@teste.invalid' $$,
  '42501', null, 'RH não libera candidato para outra unidade');

update public.candidates set full_name = 'Alterado F5 Teste' where email = 'a.f5@teste.invalid';
select is((select full_name from public.candidates where email = 'a.f5@teste.invalid'), 'Candidata A F5 Teste',
  'RH não edita o cadastro central (D-40)');

insert into public.candidate_notes (candidate_id, unit_id, kind, body, author_id)
select id, (select id from public.units where code = '01'), 'observacao', 'Observação da U01 (teste F5)', '00000000-0000-4000-a000-0000000005c1'
from public.candidates where email = 'a.f5@teste.invalid';

select throws_ok(
  $$ update public.candidates set profile_data = '{"x":1}', registered_unit_id = null $$,
  '42501', null, 'Campos fora da lista de edição não podem ser alterados por ninguém pela API');

select throws_ok(
  $$ select * from public.register_candidate('Sem Contato F5 Teste', null, null, 'Samambaia', null) $$,
  '22023', null, 'Cadastro exige e-mail ou telefone');

-- -----------------------------------------------------------------------------
-- RH da U02: vê pela região, mas não as observações da U01 (5.13)
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000005c2","role":"authenticated"}', true);

select is((select count(*)::int from public.candidates where email = 'a.f5@teste.invalid'), 1,
  'R2 vê a candidata pela região (Samambaia → U02)');
select is((select count(*)::int from public.candidate_notes n join public.candidates c on c.id = n.candidate_id
           where c.email = 'a.f5@teste.invalid'), 0,
  'R2 não vê as observações internas da U01');
select is((select count(*)::int from public.candidate_units cu join public.candidates c on c.id = cu.candidate_id
           where c.email = 'a.f5@teste.invalid'), 1,
  'R2 vê só a disponibilização da própria unidade');

-- -----------------------------------------------------------------------------
-- RH da U04: não vê a candidata A; cadastro com região desconhecida
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000005c4","role":"authenticated"}', true);

select is((select count(*)::int from public.candidates where email = 'a.f5@teste.invalid'), 0,
  'R4 não vê candidata de outra região');
select is(
  (select outcome from public.register_candidate('Outro Nome F5 Teste', 'a.f5@teste.invalid', null, null, null)),
  'duplicate_hidden', 'E-mail já cadastrado e invisível: só avisa, sem revelar dados');
select is(
  (select outcome || ':' || region_status from public.register_candidate('Candidato B F5 Teste', 'b.f5@teste.invalid', null, 'Goiânia', null)),
  'created:ambigua', 'Região desconhecida vai para revisão (ambígua)');
select is((select count(*)::int from public.candidates where email = 'b.f5@teste.invalid'), 1,
  'Cadastro manual fica disponível para a unidade de quem cadastrou');
select is((select count(*)::int from public.regions where name = 'Ceilândia'), 1,
  'RH lê o cadastro de regiões');

-- -----------------------------------------------------------------------------
-- RH da U06: telefone igual gera alerta de duplicidade, sem juntar cadastros
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000005c6","role":"authenticated"}', true);

select is(
  (select outcome from public.register_candidate('Candidata C F5 Teste', 'c.f5@teste.invalid', '+55 61 9 9999-0501', 'Recanto das Emas', null)),
  'created', 'Telefone repetido não impede o cadastro');

-- -----------------------------------------------------------------------------
-- Usuário inativo
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000005c9","role":"authenticated"}', true);

select throws_ok(
  $$ select * from public.register_candidate('Inativo Cadastra F5 Teste', 'x.f5@teste.invalid', null, null, null) $$,
  '42501', null, 'Usuário inativo não cadastra');

-- -----------------------------------------------------------------------------
-- Verificações como postgres
-- -----------------------------------------------------------------------------
reset role;

select is((select count(*)::int from public.candidate_units cu join public.candidates c on c.id = cu.candidate_id
           where c.email = 'a.f5@teste.invalid' and cu.status = 'ativo'), 2,
  'Candidata A disponível para U01 e U02 (região)');
select ok((select duplicate_suspect from public.candidates where email = 'c.f5@teste.invalid'),
  'Candidata C marcada como possível duplicata (telefone)');
select is((select registered_unit_id from public.candidates where email = 'b.f5@teste.invalid'),
  (select id from public.units where code = '04'), 'Cadastro guarda a unidade de quem cadastrou');

-- -----------------------------------------------------------------------------
-- Admin geral: revisão de região, associação e revogação
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000005a0","role":"authenticated"}', true);
set local role authenticated;

update public.candidates
set region_id = (select id from public.regions where name = 'Ceilândia'), region_status = 'revisada'
where email = 'b.f5@teste.invalid';
select is((select count(*)::int from public.candidate_units cu join public.candidates c on c.id = cu.candidate_id
           join public.units u on u.id = cu.unit_id
           where c.email = 'b.f5@teste.invalid' and u.code = '05'), 1,
  'Região revisada pelo admin libera para as unidades da região');

select is(
  (select outcome from public.register_candidate('Candidato D F5 Teste', 'd.f5@teste.invalid', null, 'Recanto das Emas', null)),
  'created', 'Admin geral cadastra candidato');
select is((select count(*)::int from public.candidate_units cu join public.candidates c on c.id = cu.candidate_id
           where c.email = 'd.f5@teste.invalid'), 0,
  'Região sem unidade associada: só o admin geral vê');

insert into public.unit_regions (unit_id, region_id, created_by)
values ((select id from public.units where code = '06'), (select id from public.regions where name = 'Recanto das Emas'),
        '00000000-0000-4000-a000-0000000005a0');
select is((select count(*)::int from public.candidate_units cu join public.candidates c on c.id = cu.candidate_id
           where c.email in ('c.f5@teste.invalid', 'd.f5@teste.invalid') and cu.status = 'ativo'), 2,
  'Associar região à unidade libera os candidatos já cadastrados da região');

update public.candidate_units set status = 'revogado', revoked_at = now(), revoked_by = '00000000-0000-4000-a000-0000000005a0'
where candidate_id = (select id from public.candidates where email = 'd.f5@teste.invalid');
delete from public.unit_regions where region_id = (select id from public.regions where name = 'Recanto das Emas');
insert into public.unit_regions (unit_id, region_id)
values ((select id from public.units where code = '06'), (select id from public.regions where name = 'Recanto das Emas'));
select is((select status::text from public.candidate_units
           where candidate_id = (select id from public.candidates where email = 'd.f5@teste.invalid')), 'revogado',
  'Revogação feita pelo admin não é desfeita pela região');

update public.candidates set full_name = 'Candidata A F5 Teste Corrigida' where email = 'a.f5@teste.invalid';
select is((select full_name from public.candidates where email = 'a.f5@teste.invalid'), 'Candidata A F5 Teste Corrigida',
  'Admin geral corrige o cadastro central (D-40)');

-- -----------------------------------------------------------------------------
-- Currículos: armazenamento confirmado, vigente e histórico (D-39, D-41)
-- -----------------------------------------------------------------------------
reset role;
insert into storage.objects (bucket_id, name, owner_id, metadata)
select 'curriculos', c.id::text || '/' || v.file, '00000000-0000-4000-a000-0000000005c1',
       jsonb_build_object('mimetype', 'application/pdf', 'size', 2048)
from public.candidates c, (values ('cv1.pdf'), ('cv2.pdf')) as v(file)
where c.email = 'a.f5@teste.invalid';

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000005c4","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$ select public.register_resume(
       (select id from public.candidates where email = 'b.f5@teste.invalid'),
       '00000000-0000-4000-c000-000000000000/cv1.pdf', 'x.pdf', repeat('c', 64), true) $$,
  '42501', null, 'Arquivo precisa estar na pasta do próprio candidato');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000005c1","role":"authenticated"}', true);
perform public.register_resume(
  (select id from public.candidates where email = 'a.f5@teste.invalid'),
  (select id::text from public.candidates where email = 'a.f5@teste.invalid') || '/cv1.pdf',
  'curriculo.pdf', repeat('a', 64), false);
perform public.register_resume(
  (select id from public.candidates where email = 'a.f5@teste.invalid'),
  (select id::text from public.candidates where email = 'a.f5@teste.invalid') || '/cv2.pdf',
  'curriculo-novo.pdf', repeat('b', 64), true);

select is((select string_agg(original_filename || '=' || is_current::text, ',' order by received_at, original_filename)
           from public.resumes r join public.candidates c on c.id = r.candidate_id where c.email = 'a.f5@teste.invalid'),
  'curriculo-novo.pdf=true,curriculo.pdf=false', 'Novo currículo vira o vigente e o anterior fica no histórico');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000005c4","role":"authenticated"}', true);
select is((select count(*)::int from storage.objects where bucket_id = 'curriculos'
           and owner_id = '00000000-0000-4000-a000-0000000005c1'), 0,
  'R4 não enxerga arquivos de candidato que não vê');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000005c2","role":"authenticated"}', true);
select is((select count(*)::int from storage.objects where bucket_id = 'curriculos'
           and owner_id = '00000000-0000-4000-a000-0000000005c1'), 2,
  'R2 (mesma região) enxerga os arquivos da candidata A');

select * from finish();
rollback;
