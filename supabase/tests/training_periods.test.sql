-- Spec 033: períodos de descarga o pausa y avisos descartados — esquema, RLS, fechas, solapamiento, idempotencia y aislamiento.
begin;
select plan(21);

select tests.create_user('a@test.local') as uid_a \gset
select tests.create_user('b@test.local') as uid_b \gset
select tests.create_exercise(:'uid_a', 'Press e2e', 'reps_weight') as ex_a \gset
select tests.create_exercise(:'uid_b', 'Ajeno e2e', 'reps_weight') as ex_b \gset

select ok(
  not has_table_privilege('authenticated', 'public.training_periods', 'insert')
    and not has_table_privilege('authenticated', 'public.training_periods', 'update')
    and not has_table_privilege('authenticated', 'public.training_periods', 'delete')
    and not has_table_privilege('authenticated', 'public.stagnation_dismissals', 'insert')
    and has_table_privilege('authenticated', 'public.training_periods', 'select'),
  'el cliente solo lee; no escribe directo'
);
select ok(
  not has_function_privilege('anon', 'public.save_training_period(text, date, date, text, uuid)', 'execute')
    and not has_function_privilege('anon', 'public.dismiss_stagnation(uuid, integer, uuid)', 'execute')
    and has_function_privilege('authenticated', 'public.delete_training_period(uuid)', 'execute'),
  'las funciones las ejecuta solo una cuenta autenticada'
);

select tests.authenticate_as(:'uid_a');
select public.save_training_period('deload', date '2026-10-05', date '2026-10-11', '  semana liviana  ', '70000000-0000-0000-0000-000000000001') as p1 \gset
select is(
  (select row(kind, start_date, end_date, note)::text from public.training_periods where id = :'p1'),
  '(deload,2026-10-05,2026-10-11,"semana liviana")', 'guarda el período con la nota recortada'
);

-- idempotencia
select is(
  public.save_training_period('deload', date '2026-10-05', date '2026-10-11', null, '70000000-0000-0000-0000-000000000001'),
  :'p1'::uuid, 'repetir la solicitud devuelve el mismo período'
);
select is((select count(*) from public.training_periods), 1::bigint, 'y no crea otro');

-- validación
select throws_ok($$ select public.save_training_period('otro', date '2026-11-01', date '2026-11-02', null, '70000000-0000-0000-0000-000000000010') $$, '22023', 'invalid_period:invalid_kind:kind', 'tipo inválido');
select throws_ok($$ select public.save_training_period('pause', date '2026-11-05', date '2026-11-01', null, '70000000-0000-0000-0000-000000000011') $$, '22023', 'invalid_period:range_inverted:end_date', 'inicio mayor que fin');
select throws_ok($$ select public.save_training_period('pause', date '2026-11-01', date '2027-02-01', null, '70000000-0000-0000-0000-000000000012') $$, '22023', 'invalid_period:too_long:end_date', 'máximo 90 días');
select lives_ok($$ select public.save_training_period('pause', date '2026-11-01', date '2026-11-01' + 89, null, '70000000-0000-0000-0000-000000000013') $$, 'justo 90 días es válido');
select throws_ok(
  format($$ select public.save_training_period('pause', date '2026-12-01', date '2026-12-02', %L, '70000000-0000-0000-0000-000000000014') $$, repeat('x', 201)),
  '22023', 'invalid_period:too_long:note', 'la nota admite hasta 200 caracteres'
);
select throws_ok($$ select public.save_training_period('deload', date '2026-10-11', date '2026-10-15', null, '70000000-0000-0000-0000-000000000015') $$, '22023', 'invalid_period:overlap:start_date', 'sin solapamiento del mismo tipo');
select lives_ok($$ select public.save_training_period('pause', date '2026-10-06', date '2026-10-08', null, '70000000-0000-0000-0000-000000000016') $$, 'un tipo distinto sí puede solaparse');
select throws_ok($$ select public.save_training_period('deload', date '2026-12-01', date '2026-12-02', null, null) $$, '22023', 'invalid_period:request_required:request_id', 'pide un identificador de solicitud');

-- avisos descartados
select public.dismiss_stagnation(:'ex_a', 5, '70000000-0000-0000-0000-000000000021');
select is((select session_count from public.stagnation_dismissals), 5, 'descartar guarda la cantidad de sesiones');
select is((public.dismiss_stagnation(:'ex_a', 9, '70000000-0000-0000-0000-000000000021')) ->> 'repeated', 'true', 'repetir la solicitud no cambia nada');
select public.dismiss_stagnation(:'ex_a', 8, '70000000-0000-0000-0000-000000000022');
select is((select session_count from public.stagnation_dismissals), 8, 'descartar de nuevo actualiza la misma fila');
select is((select count(*) from public.stagnation_dismissals), 1::bigint, 'una fila por ejercicio');
select throws_ok(format($$ select public.dismiss_stagnation(%L, 5, '70000000-0000-0000-0000-000000000023') $$, :'ex_b'), '22023', 'invalid_period:not_found:exercise_id', 'un ejercicio ajeno no se puede descartar');

-- borrar y aislamiento
select public.delete_training_period(:'p1');
select is((select count(*) from public.training_periods where id = :'p1'), 0::bigint, 'eliminar quita el período');
select tests.clear_authentication();
select tests.authenticate_as(:'uid_b');
select is((select count(*) from public.training_periods) + (select count(*) from public.stagnation_dismissals), 0::bigint, 'otra cuenta no ve nada de A');
select throws_ok(format($$ select public.delete_training_period(%L) $$, :'p1'), '22023', 'invalid_period:not_found:id', 'ni borra lo de A');

select * from finish();
rollback;
