-- Spec 029: esfuerzo (RPE) y nota por serie. Rango y pasos, retrocompatibilidad, lecturas y aislamiento.
begin;
select plan(17);

delete from public.workout_sessions;
delete from public.routines;
delete from public.exercises;

select tests.create_user('a@test.local') as uid_a \gset
select tests.create_user('b@test.local') as uid_b \gset
select tests.create_exercise(:'uid_a', 'Press e2e', 'reps_weight') as rw \gset

-- Una sesión vieja, anterior a la columna: sus series no se tocan.
select tests.create_session(:'uid_a', date '2026-10-01', 'completed') as s_old \gset
select tests.add_session_exercise(:'s_old', :'rw') as x_old \gset
select tests.add_session_set(:'x_old', 8, 60);

select (private.start_workout_at(:'uid_a', null, '10000000-0000-0000-0000-000000000001', now(), 'UTC')) ->> 'id' as sess \gset

create temp table vars (k text primary key, v text);
grant all on vars to public;
insert into vars values ('rw', :'rw'), ('sess', :'sess'), ('s_old', :'s_old');

create function pg_temp.save(p_sets text, p_finish boolean default false) returns jsonb language plpgsql as $$
declare v_sess uuid := (select v::uuid from pg_temp.vars where k = 'sess');
begin
  return public.save_workout(
    v_sess,
    ('{"exercises":[{"id":"11111111-1111-4111-8111-111111111111","exercise_id":"'
      || (select v from pg_temp.vars where k = 'rw') || '","sets":' || p_sets || '}]}')::jsonb,
    (select revision from public.workout_sessions where id = v_sess),
    p_finish
  );
end $$;

select tests.authenticate_as(:'uid_a');

-- guardar ------------------------------------------------------------------------------------------------------------
select lives_ok(
  $$ select pg_temp.save('[{"reps":8,"weight_kg":60,"effort_rpe":8,"note":"  se movió rápido  "},{"reps":8,"weight_kg":60,"effort_rpe":8.5},{"reps":8,"weight_kg":60}]') $$,
  'FR-001: guarda el esfuerzo y la nota de una serie'
);
select is(
  (select string_agg(coalesce(effort_rpe::text, '-') || '|' || coalesce(note, '-'), ' ; ' order by position)
   from public.session_sets where session_id = (select v::uuid from pg_temp.vars where k = 'sess')),
  '8.0|se movió rápido ; 8.5|- ; -|-',
  'FR-004 y FR-006: la nota se recorta, el esfuerzo faltante queda nulo y no se completa'
);
select lives_ok($$ select pg_temp.save('[{"reps":5,"effort_rpe":1},{"reps":5,"effort_rpe":10}]') $$, 'FR-003: RPE 1 y 10 son válidos');

select throws_ok($$ select pg_temp.save('[{"reps":5,"effort_rpe":0.5}]') $$, '22023', 'invalid_session:invalid_effort:sets', 'FR-003: RPE menor que 1 se rechaza');
select throws_ok($$ select pg_temp.save('[{"reps":5,"effort_rpe":10.5}]') $$, '22023', 'invalid_session:invalid_effort:sets', 'FR-003: RPE mayor que 10 se rechaza');
select throws_ok($$ select pg_temp.save('[{"reps":5,"effort_rpe":7.3}]') $$, '22023', 'invalid_session:invalid_effort:sets', 'FR-003: solo pasos de 0,5');
select throws_ok($$ select pg_temp.save('[{"reps":5,"effort_rpe":"8"}]') $$, '22023', 'invalid_session:invalid_set:sets', 'un esfuerzo que no es número se rechaza');
select throws_ok(
  format($$ select pg_temp.save('[{"reps":5,"note":"%s"}]') $$, repeat('x', 201)),
  '22023', 'invalid_session:invalid_set:sets', 'la nota admite hasta 200 caracteres'
);
select lives_ok(
  format($$ select pg_temp.save('[{"reps":5,"note":"%s"}]') $$, repeat('x', 200)),
  'una nota de 200 caracteres es válida'
);

-- una serie con solo esfuerzo o solo nota no es una serie
select lives_ok($$ select pg_temp.save('[{"effort_rpe":8},{"note":"nada"},{"reps":6,"effort_rpe":7}]') $$, 'las series sin ningún valor se descartan como antes');
select is(
  (select count(*) from public.session_sets where session_id = (select v::uuid from pg_temp.vars where k = 'sess')),
  1::bigint, 'FR-004: una serie con solo esfuerzo no existe (la regla de valores no cambia)'
);

-- lecturas -----------------------------------------------------------------------------------------------------------
select lives_ok($$ select pg_temp.save('[{"reps":8,"weight_kg":60,"effort_rpe":8},{"reps":8,"weight_kg":60,"effort_rpe":9.5,"note":"al límite"},{"reps":8,"weight_kg":60}]', true) $$, 'se termina la sesión');
select is(
  (select sets::text from public.exercise_progress(:'rw') where session_id = (select v::uuid from pg_temp.vars where k = 'sess')),
  '[{"reps": 8, "weight_kg": 60.00, "effort_rpe": 8.0}, {"note": "al límite", "reps": 8, "weight_kg": 60.00, "effort_rpe": 9.5}, {"reps": 8, "weight_kg": 60.00}]',
  'FR-005: exercise_progress devuelve el esfuerzo y la nota solo cuando existen'
);
select is(
  (select sets::text from public.exercise_history(:'rw') where session_id = (select v::uuid from pg_temp.vars where k = 'sess')),
  '[{"reps": 8, "weight_kg": 60.00, "effort_rpe": 8.0}, {"note": "al límite", "reps": 8, "weight_kg": 60.00, "effort_rpe": 9.5}, {"reps": 8, "weight_kg": 60.00}]',
  'FR-005: exercise_history, igual'
);
select is(
  (select sets::text from public.exercise_progress(:'rw') where session_id = (select v::uuid from pg_temp.vars where k = 's_old')),
  '[{"reps": 8, "weight_kg": 60.00}]', 'FR-006: la serie anterior a la columna se lee sin esfuerzo inventado'
);

-- aislamiento --------------------------------------------------------------------------------------------------------
select tests.clear_authentication();
select tests.authenticate_as(:'uid_b');
select is((select count(*) from public.session_sets), 0::bigint, 'FR-009: otra cuenta no ve las series ni su esfuerzo');
select is((select count(*) from public.exercise_progress(:'rw')), 0::bigint, 'FR-009: ni por las lecturas');
select tests.clear_authentication();

select * from finish();
rollback;
