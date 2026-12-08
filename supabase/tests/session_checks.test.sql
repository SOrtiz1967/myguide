-- Spec 034: chequeo de sesión — campos opcionales, rangos, mezcla y borrado con null, idempotencia, sesión ajena y aislamiento.
begin;
select plan(18);

select tests.create_user('a@test.local') as uid_a \gset
select tests.create_user('b@test.local') as uid_b \gset
select tests.create_session(:'uid_a', date '2026-11-02', 'planned') as s_a \gset
select tests.create_session(:'uid_b', date '2026-11-02', 'planned') as s_b \gset

select ok(
  not has_table_privilege('authenticated', 'public.session_checks', 'insert')
    and not has_table_privilege('authenticated', 'public.session_checks', 'update')
    and not has_table_privilege('authenticated', 'public.session_checks', 'delete')
    and has_table_privilege('authenticated', 'public.session_checks', 'select')
    and not has_function_privilege('anon', 'public.save_session_check(uuid, jsonb, jsonb, uuid)', 'execute')
    and has_function_privilege('authenticated', 'public.save_session_check(uuid, jsonb, jsonb, uuid)', 'execute'),
  'el cliente solo lee y la función la ejecuta solo una cuenta autenticada'
);

select tests.authenticate_as(:'uid_a');

-- subconjunto de campos
select public.save_session_check(:'s_a', '{"sleep":4,"fatigue":2}', null, '80000000-0000-0000-0000-000000000001');
select is(
  (select coalesce(pre_sleep::text, '-') || '|' || coalesce(pre_energy::text, '-') || '|' || coalesce(pre_fatigue::text, '-') || '|' || coalesce(pre_stress::text, '-') from public.session_checks),
  '4|-|2|-', 'FR-001/FR-002: guarda un subconjunto; lo omitido queda sin dato, no en un valor intermedio'
);

-- idempotencia
select is((public.save_session_check(:'s_a', '{"sleep":1}', null, '80000000-0000-0000-0000-000000000001')) ->> 'repeated', 'true', 'repetir la solicitud no cambia nada');
select is((select pre_sleep from public.session_checks), 4::smallint, 'y lo guardado sigue igual');

-- mezcla: lo omitido no se borra; el posterior se suma
select public.save_session_check(:'s_a', '{"energy":3,"aches":["knees","lower_back","knees"],"note":"  rodilla izquierda  "}', '{"performance":5,"completed":true,"difficulty":3}', '80000000-0000-0000-0000-000000000002');
select is(
  (select pre_sleep::text || '|' || pre_energy::text || '|' || pre_fatigue::text || '|' || post_performance::text || '|' || post_difficulty::text || '|' || post_completed::text from public.session_checks),
  '4|3|2|5|3|true', 'un campo omitido no borra y el chequeo posterior se agrega al previo'
);
select is((select pre_aches::text from public.session_checks), '{knees,lower_back}', 'las molestias se normalizan sin repetidos');
select is((select pre_note from public.session_checks), 'rodilla izquierda', 'la nota se recorta');
select is((select count(*) from public.session_checks), 1::bigint, 'una fila por sesión');

-- null explícito borra
select public.save_session_check(:'s_a', '{"sleep":null,"aches":null}', '{"completed":null}', '80000000-0000-0000-0000-000000000003');
select is(
  (select (pre_sleep is null)::text || '|' || (pre_aches is null)::text || '|' || (post_completed is null)::text || '|' || pre_energy::text from public.session_checks),
  'true|true|true|3', 'null explícito borra solo ese campo'
);

-- validación
select throws_ok($$ select public.save_session_check(null, '{}', null, '80000000-0000-0000-0000-000000000010') $$, '22023', 'invalid_check:not_found:session_id', 'sesión inexistente');
select throws_ok(format($$ select public.save_session_check(%L, '{"energy":6}', null, '80000000-0000-0000-0000-000000000011') $$, :'s_a'), '22023', 'invalid_check:out_of_range:pre_energy', 'la escala va de 1 a 5');
select throws_ok(format($$ select public.save_session_check(%L, '{"energy":0}', null, '80000000-0000-0000-0000-000000000012') $$, :'s_a'), '22023', 'invalid_check:out_of_range:pre_energy', 'el 0 no es válido');
select throws_ok(format($$ select public.save_session_check(%L, '{"stress":2.5}', null, '80000000-0000-0000-0000-000000000013') $$, :'s_a'), '22023', 'invalid_check:out_of_range:pre_stress', 'solo enteros');
select throws_ok(format($$ select public.save_session_check(%L, '{"aches":["cabeza"]}', null, '80000000-0000-0000-0000-000000000014') $$, :'s_a'), '22023', 'invalid_check:invalid_aches:pre_aches', 'las zonas son de una lista cerrada');
select throws_ok(format($$ select public.save_session_check(%L, null, jsonb_build_object('note', repeat('x', 201)), '80000000-0000-0000-0000-000000000015') $$, :'s_a'), '22023', 'invalid_check:too_long:post_note', 'la nota admite hasta 200 caracteres');

-- una fila sin ningún valor no se guarda
select public.save_session_check(:'s_a', '{"energy":null,"fatigue":null,"stress":null,"note":null}', '{"performance":null,"difficulty":null,"note":null}', '80000000-0000-0000-0000-000000000004');
select is((select count(*) from public.session_checks), 0::bigint, 'sin ningún valor la fila se elimina');

-- sesión ajena y aislamiento
select throws_ok(format($$ select public.save_session_check(%L, '{"energy":3}', null, '80000000-0000-0000-0000-000000000020') $$, :'s_b'), '22023', 'invalid_check:not_found:session_id', 'no se puede registrar en la sesión de otra cuenta');
select public.save_session_check(:'s_a', '{"energy":4}', null, '80000000-0000-0000-0000-000000000005');
select tests.clear_authentication();
select tests.authenticate_as(:'uid_b');
select is((select count(*) from public.session_checks), 0::bigint, 'FR-010: otra cuenta no ve el chequeo de A');
select tests.clear_authentication();

select * from finish();
rollback;
