-- Spec 027: historial inmutable del objetivo de macros, validación de rangos, idempotencia, quitar y aislamiento.
begin;
select plan(22);

select tests.create_user('a@test.local') as uid_a \gset
select tests.create_user('b@test.local') as uid_b \gset
select tests.set_profile_timezone(:'uid_a', 'America/Argentina/Buenos_Aires');

-- esquema y permisos -------------------------------------------------------------------------------------------------
select ok(
  not has_table_privilege('authenticated', 'public.macro_goals', 'insert')
    and not has_table_privilege('authenticated', 'public.macro_goals', 'update')
    and not has_table_privilege('authenticated', 'public.macro_goals', 'delete')
    and has_table_privilege('authenticated', 'public.macro_goals', 'select'),
  'FR-005: el cliente solo lee; no escribe directo'
);
select ok(
  not has_function_privilege('anon', 'public.set_macro_goal(integer, integer, integer, integer, integer, integer, text, jsonb, uuid, text)', 'execute')
    and has_function_privilege('authenticated', 'public.set_macro_goal(integer, integer, integer, integer, integer, integer, text, jsonb, uuid, text)', 'execute'),
  'set_macro_goal la ejecuta solo una cuenta autenticada'
);

-- fijar ----------------------------------------------------------------------------------------------------------------
select effective_from from private.set_macro_goal_at(
  :'uid_a', 140, 180, 60, 90, 200, 300, 'formula_015', '{"weight_kg": 80}'::jsonb,
  '50000000-0000-0000-0000-000000000001', '2026-11-02 15:00+00', 'America/Argentina/Buenos_Aires'
);
select is(
  (select row(effective_from, protein_min_g, protein_max_g, fat_min_g, fat_max_g, carbs_min_g, carbs_max_g, method)::text
   from public.macro_goals where client_request_id = '50000000-0000-0000-0000-000000000001'),
  '(2026-11-02,140,180,60,90,200,300,formula_015)', 'FR-002: guarda los rangos con la vigencia del «hoy» de la persona'
);
select is((select inputs ->> 'weight_kg' from public.macro_goals where user_id = :'uid_a'), '80', 'guarda las entradas usadas (Principio V)');

-- idempotencia ---------------------------------------------------------------------------------------------------------
select effective_from from private.set_macro_goal_at(
  :'uid_a', 100, 120, 50, 70, 100, 150, 'manual', null,
  '50000000-0000-0000-0000-000000000001', '2026-11-03 15:00+00', 'America/Argentina/Buenos_Aires'
);
select is((select count(*) from public.macro_goals where user_id = :'uid_a'), 1::bigint, 'FR-011: repetir la solicitud no duplica ni cambia lo guardado');

-- historial inmutable --------------------------------------------------------------------------------------------------
select md5(g::text) as first_row from public.macro_goals g where client_request_id = '50000000-0000-0000-0000-000000000001' \gset
select effective_from from private.set_macro_goal_at(
  :'uid_a', 150, 190, 60, 90, 180, 260, 'manual', null,
  '50000000-0000-0000-0000-000000000002', '2026-11-09 15:00+00', 'America/Argentina/Buenos_Aires'
);
select is((select count(*) from public.macro_goals where user_id = :'uid_a'), 2::bigint, 'FR-005: cambiar agrega una fila');
select is(
  (select md5(g::text) from public.macro_goals g where client_request_id = '50000000-0000-0000-0000-000000000001'),
  :'first_row', 'y la anterior queda idéntica'
);

-- quitar -------------------------------------------------------------------------------------------------------------
select removed from private.set_macro_goal_at(
  :'uid_a', null, null, null, null, null, null, 'manual', null,
  '50000000-0000-0000-0000-000000000003', '2026-11-12 15:00+00', 'America/Argentina/Buenos_Aires'
);
select is(
  (select protein_min_g is null and carbs_max_g is null from public.macro_goals where client_request_id = '50000000-0000-0000-0000-000000000003'),
  true, 'todo nulo quita el objetivo: una fila vacía, sin borrar las anteriores'
);
select is((select count(*) from public.macro_goals where user_id = :'uid_a'), 3::bigint, 'el historial conserva las tres filas');

-- validación ------------------------------------------------------------------------------------------------------------
select throws_ok(
  $$ select * from private.set_macro_goal_at('00000000-0000-0000-0000-000000000000', 140, 180, 60, 90, 200, 300, 'manual', null, null, now(), 'UTC') $$,
  '22023', 'invalid_macro_goal:request_required:request_id', 'sin identificador de solicitud se rechaza'
);
select throws_ok(
  format($$ select * from private.set_macro_goal_at(%L, 140, 180, 60, 90, null, null, 'manual', null, '50000000-0000-0000-0000-000000000010', now(), 'UTC') $$, :'uid_a'),
  '22023', 'invalid_macro_goal:incomplete:macros', 'o están todos los valores o ninguno'
);
select throws_ok(
  format($$ select * from private.set_macro_goal_at(%L, 200, 140, 60, 90, 200, 300, 'manual', null, '50000000-0000-0000-0000-000000000011', now(), 'UTC') $$, :'uid_a'),
  '22023', 'invalid_macro_goal:range_inverted:protein', 'el mínimo de proteína no supera al máximo'
);
select throws_ok(
  format($$ select * from private.set_macro_goal_at(%L, 140, 180, 100, 60, 200, 300, 'manual', null, '50000000-0000-0000-0000-000000000012', now(), 'UTC') $$, :'uid_a'),
  '22023', 'invalid_macro_goal:range_inverted:fat', 'ídem para grasas'
);
select throws_ok(
  format($$ select * from private.set_macro_goal_at(%L, 20, 180, 60, 90, 200, 300, 'manual', null, '50000000-0000-0000-0000-000000000013', now(), 'UTC') $$, :'uid_a'),
  '22023', 'invalid_macro_goal:out_of_range:protein', 'proteína: de 30 a 400 g'
);
select throws_ok(
  format($$ select * from private.set_macro_goal_at(%L, 140, 180, 60, 300, 200, 300, 'manual', null, '50000000-0000-0000-0000-000000000014', now(), 'UTC') $$, :'uid_a'),
  '22023', 'invalid_macro_goal:out_of_range:fat', 'grasas: de 20 a 250 g'
);
select throws_ok(
  format($$ select * from private.set_macro_goal_at(%L, 140, 180, 60, 90, 0, 1000, 'manual', null, '50000000-0000-0000-0000-000000000015', now(), 'UTC') $$, :'uid_a'),
  '22023', 'invalid_macro_goal:out_of_range:carbs', 'hidratos: de 0 a 900 g'
);
select throws_ok(
  format($$ select * from private.set_macro_goal_at(%L, 140, 180, 60, 90, 200, 300, 'otro', null, '50000000-0000-0000-0000-000000000016', now(), 'UTC') $$, :'uid_a'),
  '22023', 'invalid_macro_goal:invalid_value:method', 'el método es de la lista'
);
select throws_ok(
  format($$ select * from private.set_macro_goal_at(%L, 140, 180, 60, 90, 200, 300, 'manual', jsonb_build_object('x', repeat('a', 3000)), '50000000-0000-0000-0000-000000000017', now(), 'UTC') $$, :'uid_a'),
  '22023', 'invalid_macro_goal:invalid_value:inputs', 'las entradas tienen un tope de 2 KB'
);
select is((select count(*) from public.macro_goals where user_id = :'uid_a'), 3::bigint, 'lo rechazado no deja filas');

-- aislamiento y sesión -----------------------------------------------------------------------------------------------
select tests.authenticate_as(:'uid_a');
select is((select count(*) from public.macro_goals), 3::bigint, 'la cuenta A ve lo suyo');
select tests.clear_authentication();
select tests.authenticate_as(:'uid_b');
select is((select count(*) from public.macro_goals), 0::bigint, 'la cuenta B no ve nada de A');
select throws_ok(
  $$ insert into public.macro_goals (user_id, effective_from, method, client_request_id) values (auth.uid(), '2026-11-01', 'manual', gen_random_uuid()) $$,
  '42501', null, 'y no inserta directo'
);
select tests.clear_authentication();

select * from finish();
rollback;
