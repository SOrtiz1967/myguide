-- Spec 030: criterio de progresión por ejercicio — esquema, RLS, rangos, idempotencia, ejercicio ajeno y borrado.
begin;
select plan(17);

select tests.create_user('a@test.local') as uid_a \gset
select tests.create_user('b@test.local') as uid_b \gset
select tests.create_exercise(:'uid_a', 'Press e2e', 'reps_weight') as ex_a \gset
select tests.create_exercise(:'uid_b', 'Ajeno e2e', 'reps_weight') as ex_b \gset

select ok(
  not has_table_privilege('authenticated', 'public.exercise_progression_settings', 'insert')
    and not has_table_privilege('authenticated', 'public.exercise_progression_settings', 'update')
    and not has_table_privilege('authenticated', 'public.exercise_progression_settings', 'delete')
    and has_table_privilege('authenticated', 'public.exercise_progression_settings', 'select'),
  'el cliente solo lee; no escribe directo'
);
select ok(
  not has_function_privilege('anon', 'public.save_progression_setting(uuid, smallint, smallint, numeric, boolean, uuid)', 'execute')
    and has_function_privilege('authenticated', 'public.save_progression_setting(uuid, smallint, smallint, numeric, boolean, uuid)', 'execute'),
  'save_progression_setting la ejecuta solo una cuenta autenticada'
);

select tests.authenticate_as(:'uid_a');
select public.save_progression_setting(:'ex_a', 8::smallint, 12::smallint, 2.5, true, '60000000-0000-0000-0000-000000000001');
select is(
  (select row(rep_min, rep_max, increment_kg, enabled)::text from public.exercise_progression_settings),
  '(8,12,2.50,t)', 'guarda el rango, el incremento y la activación'
);

-- idempotencia y actualización -----------------------------------------------------------------------------------------
select is(
  (public.save_progression_setting(:'ex_a', 5::smallint, 6::smallint, 10, false, '60000000-0000-0000-0000-000000000001')) ->> 'repeated',
  'true', 'repetir la solicitud no cambia nada'
);
select is((select rep_min from public.exercise_progression_settings), 8::smallint, 'y lo guardado sigue igual');
select public.save_progression_setting(:'ex_a', 6::smallint, 10::smallint, 5, false, '60000000-0000-0000-0000-000000000002');
select is(
  (select row(rep_min, rep_max, increment_kg, enabled)::text from public.exercise_progression_settings),
  '(6,10,5.00,f)', 'una solicitud nueva actualiza la preferencia'
);
select is((select count(*) from public.exercise_progression_settings), 1::bigint, 'sigue siendo una fila por ejercicio');

-- validación ------------------------------------------------------------------------------------------------------------
select throws_ok(
  format($$ select public.save_progression_setting(%L, 8::smallint, 8::smallint, 2.5, true, '60000000-0000-0000-0000-000000000010') $$, :'ex_a'),
  '22023', 'invalid_progression:range_inverted:reps', 'el mínimo es menor que el máximo'
);
select throws_ok(
  format($$ select public.save_progression_setting(%L, 0::smallint, 12::smallint, 2.5, true, '60000000-0000-0000-0000-000000000011') $$, :'ex_a'),
  '22023', 'invalid_progression:out_of_range:reps', 'el mínimo es al menos 1'
);
select throws_ok(
  format($$ select public.save_progression_setting(%L, 8::smallint, 51::smallint, 2.5, true, '60000000-0000-0000-0000-000000000012') $$, :'ex_a'),
  '22023', 'invalid_progression:out_of_range:reps', 'el máximo llega hasta 50'
);
select throws_ok(
  format($$ select public.save_progression_setting(%L, 8::smallint, 12::smallint, 21, true, '60000000-0000-0000-0000-000000000013') $$, :'ex_a'),
  '22023', 'invalid_progression:out_of_range:increment_kg', 'el incremento llega hasta 20 kg'
);
select throws_ok(
  format($$ select public.save_progression_setting(%L, 8::smallint, 12::smallint, 2.3, true, '60000000-0000-0000-0000-000000000014') $$, :'ex_a'),
  '22023', 'invalid_progression:out_of_range:increment_kg', 'en pasos de 0,25'
);
select lives_ok(
  format($$ select public.save_progression_setting(%L, 8::smallint, 15::smallint, 0, true, '60000000-0000-0000-0000-000000000015') $$, :'ex_a'),
  'un incremento de 0 es válido (progresión por repeticiones)'
);
select throws_ok(
  format($$ select public.save_progression_setting(%L, 8::smallint, 12::smallint, 2.5, true, '60000000-0000-0000-0000-000000000016') $$, :'ex_b'),
  '22023', 'invalid_progression:not_found:exercise_id', 'no se puede definir sobre el ejercicio propio de otra cuenta'
);
select throws_ok(
  format($$ select public.save_progression_setting(%L, 8::smallint, 12::smallint, 2.5, true, null) $$, :'ex_a'),
  '22023', 'invalid_progression:request_required:request_id', 'sin identificador de solicitud se rechaza'
);
select tests.clear_authentication();

-- aislamiento -----------------------------------------------------------------------------------------------------------
select tests.authenticate_as(:'uid_b');
select is((select count(*) from public.exercise_progression_settings), 0::bigint, 'otra cuenta no ve el criterio de A');
select tests.clear_authentication();

-- borrar el ejercicio no arrastra el criterio, que queda huérfano e inofensivo (Principio II) --------------------------
delete from public.exercises where id = :'ex_a';
select is(
  (select count(*) from public.exercise_progression_settings where exercise_id is null and user_id = :'uid_a'), 1::bigint,
  'al borrar el ejercicio la preferencia queda huérfana en vez de arrastrar datos'
);

select * from finish();
rollback;
