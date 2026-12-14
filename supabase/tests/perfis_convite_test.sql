-- =============================================================================
-- Testes de convite e criação de perfis — SuperRH Intelligence (Fase 3)
-- Executar: SUPABASE_YES=1 npm run test:db   (no superrh-dev, sem Docker, D-20)
-- Todos os usuários e dados abaixo são FICTÍCIOS e descartados no ROLLBACK.
--
-- Cenário:
--   Já cadastrados: admin geral (A0), admin da unidade 01 (U1), RH da unidade 01 (R1)
--   Convites recentes, sem acesso: N1, N2, N3, N4
--   Convite vencido (há 2 horas): VE · Conta que já entrou no sistema: US
-- =============================================================================
begin;
select plan(17);

-- -----------------------------------------------------------------------------
-- Dados fictícios (como postgres)
-- -----------------------------------------------------------------------------
insert into auth.users (id, email, created_at, last_sign_in_at) values
  ('00000000-0000-4000-a000-000000000a00', 'admin.geral@teste.invalid', now() - interval '30 days', now()),
  ('00000000-0000-4000-a000-000000000b01', 'admin.u01@teste.invalid', now() - interval '30 days', now()),
  ('00000000-0000-4000-a000-000000000c01', 'rh1.u01@teste.invalid', now() - interval '30 days', now()),
  ('00000000-0000-4000-e000-000000000001', 'novo1@teste.invalid', now(), null),
  ('00000000-0000-4000-e000-000000000002', 'novo2@teste.invalid', now(), null),
  ('00000000-0000-4000-e000-000000000003', 'novo3@teste.invalid', now(), null),
  ('00000000-0000-4000-e000-000000000004', 'novo4@teste.invalid', now(), null),
  ('00000000-0000-4000-e000-0000000000a1', 'vencido@teste.invalid', now() - interval '2 hours', null),
  ('00000000-0000-4000-e000-0000000000a2', 'usado@teste.invalid', now(), now());

insert into public.profiles (id, email, full_name, role, unit_id) values
  ('00000000-0000-4000-a000-000000000a00', 'admin.geral@teste.invalid', 'Admin Geral Teste', 'admin_geral', null),
  ('00000000-0000-4000-a000-000000000b01', 'admin.u01@teste.invalid', 'Admin U01 Teste', 'admin_unidade', (select id from public.units where code = '01')),
  ('00000000-0000-4000-a000-000000000c01', 'rh1.u01@teste.invalid', 'RH1 U01 Teste', 'rh', (select id from public.units where code = '01'));

-- -----------------------------------------------------------------------------
-- RH (R1): não convida ninguém
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000c01","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$ insert into public.profiles (id, email, full_name, role, unit_id)
     values ('00000000-0000-4000-e000-000000000001', 'novo1@teste.invalid', 'Novo Teste', 'rh',
             (select unit_id from public.profiles where id = '00000000-0000-4000-a000-000000000c01')) $$,
  '42501', null, 'RH não cria perfis');

reset role;

-- -----------------------------------------------------------------------------
-- Admin da unidade 01 (U1)
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000b01","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$ insert into public.profiles (id, email, full_name, role, unit_id)
     values ('00000000-0000-4000-e000-000000000001', 'novo1@teste.invalid', 'Novo Teste', 'admin_unidade',
             (select id from public.units where code = '01')) $$,
  '42501', null, 'Admin da unidade não cria outro admin de unidade');

select throws_ok(
  $$ insert into public.profiles (id, email, full_name, role, unit_id)
     values ('00000000-0000-4000-e000-000000000001', 'novo1@teste.invalid', 'Novo Teste', 'rh',
             (select id from public.units where code = '04')) $$,
  '42501', null, 'Admin da unidade não cria RH em outra unidade');

select throws_ok(
  $$ insert into public.profiles (id, email, full_name, role, unit_id)
     values ('00000000-0000-4000-e000-000000000001', 'outro@teste.invalid', 'Novo Teste', 'rh',
             (select id from public.units where code = '01')) $$,
  '42501', null, 'Perfil exige o mesmo e-mail da conta convidada');

select throws_ok(
  $$ insert into public.profiles (id, email, full_name, role, unit_id)
     values ('00000000-0000-4000-e000-0000000000a1', 'vencido@teste.invalid', 'Vencido Teste', 'rh',
             (select id from public.units where code = '01')) $$,
  '42501', null, 'Perfil não é criado para convite com mais de 1 hora');

select throws_ok(
  $$ insert into public.profiles (id, email, full_name, role, unit_id)
     values ('00000000-0000-4000-e000-0000000000a2', 'usado@teste.invalid', 'Usado Teste', 'rh',
             (select id from public.units where code = '01')) $$,
  '42501', null, 'Perfil não é criado para conta que já entrou no sistema');

select throws_ok(
  $$ insert into public.profiles (id, email, full_name, role, unit_id, active)
     values ('00000000-0000-4000-e000-000000000001', 'novo1@teste.invalid', 'Novo Teste', 'rh',
             (select id from public.units where code = '01'), false) $$,
  '42501', null, 'App não escolhe a coluna active ao criar perfil');

select lives_ok(
  $$ insert into public.profiles (id, email, full_name, role, unit_id)
     values ('00000000-0000-4000-e000-000000000001', 'novo1@teste.invalid', 'Novo RH Teste', 'rh',
             (select id from public.units where code = '01')) $$,
  'Admin da unidade cria RH da própria unidade');

select is((select count(*)::int from public.profiles where id = '00000000-0000-4000-e000-000000000001'), 1,
  'Admin da unidade vê o RH que convidou');

reset role;

-- -----------------------------------------------------------------------------
-- Convidado sem perfil (N2) não cria o próprio perfil
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-e000-000000000002","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$ insert into public.profiles (id, email, full_name, role, unit_id)
     values ('00000000-0000-4000-e000-000000000002', 'novo2@teste.invalid', 'Novo Dois Teste', 'admin_geral', null) $$,
  '42501', null, 'Convidado não cria o próprio perfil');

reset role;

-- -----------------------------------------------------------------------------
-- Admin geral (A0)
-- -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000a00","role":"authenticated"}', true);
set local role authenticated;

select lives_ok(
  $$ insert into public.profiles (id, email, full_name, role, unit_id)
     values ('00000000-0000-4000-e000-000000000003', 'novo3@teste.invalid', 'Novo Admin U02 Teste', 'admin_unidade',
             (select id from public.units where code = '02')) $$,
  'Admin geral cria admin de unidade');

select lives_ok(
  $$ insert into public.profiles (id, email, full_name, role, unit_id)
     values ('00000000-0000-4000-e000-000000000004', 'novo4@teste.invalid', 'Novo Admin Geral Teste', 'admin_geral', null) $$,
  'Admin geral cria outro admin geral');

update public.profiles set active = false, role = 'rh', unit_id = (select id from public.units where code = '01')
  where id = '00000000-0000-4000-a000-000000000a00';

select throws_ok(
  $$ update public.profiles set email = 'trocado@teste.invalid'
     where id = '00000000-0000-4000-a000-000000000b01' $$,
  '42501', null, 'E-mail do perfil não é alterado pelo app');

select lives_ok(
  $$ update public.profiles set active = false where id = '00000000-0000-4000-a000-000000000b01' $$,
  'Admin geral desativa admin de unidade');

reset role;

select is(
  (select role::text || ':' || active::text from public.profiles where id = '00000000-0000-4000-a000-000000000a00'),
  'admin_geral:true', 'Admin geral não se rebaixa nem se desativa');

select is((select active from public.profiles where id = '00000000-0000-4000-a000-000000000b01'), false,
  'Desativação do admin de unidade gravada');

select is(
  (select count(*)::int from public.audit_logs
    where table_name = 'profiles' and action = 'INSERT'
      and record_id = '00000000-0000-4000-e000-000000000001'
      and actor_id = '00000000-0000-4000-a000-000000000b01'),
  1, 'Criação de perfil fica na auditoria com o autor do convite');

select * from finish();
rollback;
