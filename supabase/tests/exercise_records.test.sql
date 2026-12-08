-- Spec 032: récords derivados del historial. Primer registro, empate, un evento por sesión y tipo, corrección y aislamiento.
begin;
select plan(16);

delete from public.workout_sessions;
delete from public.routines;
delete from public.exercises;

select tests.create_user('a@test.local') as uid_a \gset
select tests.create_user('b@test.local') as uid_b \gset
select tests.create_exercise(:'uid_a', 'Press e2e', 'reps_weight') as rw \gset
select tests.create_exercise(:'uid_a', 'Plancha', 'duration') as plank \gset

select tests.create_session(:'uid_a', date '2026-10-01', 'completed') as s1 \gset
select tests.create_session(:'uid_a', date '2026-10-08', 'completed') as s2 \gset
select tests.create_session(:'uid_a', date '2026-10-15', 'completed') as s3 \gset
select tests.create_session(:'uid_a', date '2026-10-22', 'completed') as s4 \gset
select tests.create_session(:'uid_a', date '2026-10-29', 'completed') as s5 \gset
select tests.create_session(:'uid_a', date '2026-11-05', 'completed') as s6 \gset
select tests.create_session(:'uid_a', date '2026-11-12', 'planned') as s_plan \gset

select tests.add_session_exercise(:'s1', :'rw') as x1 \gset
select tests.add_session_set(:'x1', 10, 25);
select tests.add_session_set(:'x1', 8, 25);
select tests.add_session_exercise(:'s2', :'rw') as x2 \gset
select tests.add_session_set(:'x2', 10, 27.5);
select tests.add_session_exercise(:'s3', :'rw') as x3 \gset
select tests.add_session_set(:'x3', 8, 27.5);
select tests.add_session_exercise(:'s4', :'rw') as x4 \gset
select tests.add_session_set(:'x4', 12, 25);
select tests.add_session_exercise(:'s5', :'rw') as x5 \gset
select tests.add_session_set(:'x5', 10, 27.5);
select tests.add_session_exercise(:'s6', :'rw') as x6 \gset
select tests.add_session_set(:'x6', 5, 30);
select tests.add_session_set(:'x6', 6, 30);
select tests.add_session_exercise(:'s_plan', :'rw') as xp \gset
select tests.add_session_set(:'xp', 5, 100);

select tests.add_session_exercise(:'s1', :'plank') as xd1 \gset
select tests.add_session_set(:'xd1', null, null, 60);
select tests.add_session_exercise(:'s2', :'plank') as xd2 \gset
select tests.add_session_set(:'xd2', null, null, 60);
select tests.add_session_set(:'xd2', null, null, 75);

create temp table vars (k text primary key, v text);
grant all on vars to public;
insert into vars values ('rw', :'rw'), ('plank', :'plank'), ('s6', :'s6');

create function pg_temp.events(p_type text, p_range text default null) returns text language sql as $$
  select string_agg(trim_scale(value)::text || case when is_baseline then '*' else '' end, ',' order by session_date, value)
  from public.exercise_records((select v::uuid from pg_temp.vars where k = 'rw'))
  where record_type = p_type and rep_range is not distinct from p_range
$$;
grant execute on function pg_temp.events(text, text) to public;

select tests.authenticate_as(:'uid_a');

select is(pg_temp.events('max_weight'), '25*,27.5,30', 'FR-001/FR-004: el primer peso es punto de partida y cada mejora es un evento; el empate (27,5 de nuevo) no lo es');
select is(
  (select string_agg(weight_kg::text || ':' || trim_scale(value)::text || case when is_baseline then '*' else '' end, ',' order by session_date, weight_kg)
   from public.exercise_records(:'rw') where record_type = 'reps_at_weight'),
  '25.00:10*,27.50:10*,25.00:12,30.00:6*', 'repeticiones con el mismo peso: una base por peso y mejora solo si supera'
);
select is(pg_temp.events('best_e1rm'), '33.33*,36.67', 'FR-010: 1RM estimado por Epley, solo mejora cuando supera el anterior');
select is(pg_temp.events('best_set_volume'), '250*,275,300', 'mejor volumen de una serie');
select is(pg_temp.events('best_session_volume'), '450*', 'mejor volumen de sesión: solo el punto de partida si nunca se supera');
select is(pg_temp.events('best_in_range', '6-10'), '25*,27.5,30', 'mejor peso en el rango 6–10');
select is(pg_temp.events('best_in_range', '11-15'), '25*', 'rango 11–15 con su punto de partida');
select is(pg_temp.events('best_in_range', '1-5'), '30*', 'rango 1–5');
select is(
  (select count(*) from public.exercise_records(:'rw') where session_id = :'s6' and record_type = 'max_weight'),
  1::bigint, 'dos series que baten el récord en la misma sesión dan un solo evento por tipo'
);
select is(
  (select reps from public.exercise_records(:'rw') where session_id = :'s6' and record_type = 'best_in_range' and rep_range = '6-10'),
  6, 'a igual valor se elige la serie con más repeticiones'
);
select is(
  (select count(*) from public.exercise_records(:'rw') where session_date = date '2026-11-12'),
  0::bigint, 'una sesión planificada no genera récords'
);
select is(
  (select string_agg(trim_scale(value)::text || case when is_baseline then '*' else '' end, ',' order by session_date)
   from public.exercise_records(:'plank') where record_type = 'best_duration'),
  '60*,75', 'ejercicios por duración: mejor marca'
);
select is(
  (select count(*) from public.exercise_records(:'rw')),
  (select count(*) from public.exercise_records(:'rw')),
  'FR-006: leer dos veces da lo mismo, sin duplicados'
);

-- corrección: al eliminar las series de la sesión 6, el récord de 30 kg desaparece
select tests.clear_authentication();
delete from public.session_sets where session_id = :'s6';
select tests.authenticate_as(:'uid_a');
select is(pg_temp.events('max_weight'), '25*,27.5', 'FR-007: eliminar el registro de origen recalcula los récords');

-- aislamiento y permisos
select tests.clear_authentication();
select tests.authenticate_as(:'uid_b');
select is((select count(*) from public.exercise_records(:'rw')), 0::bigint, 'FR-008: otra cuenta no ve los récords de A');
select tests.clear_authentication();
select throws_like($$ select * from public.exercise_records(gen_random_uuid()) $$, 'session_expired%', 'sin sesión no lee nada');

select * from finish();
rollback;
