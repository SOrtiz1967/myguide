-- Spec 031: volumen por grupo muscular. Instantánea de músculos, conteo directo e indirecto, filtros y aislamiento.
begin;
select plan(20);

delete from public.workout_sessions;
delete from public.routines;
delete from public.exercises;

select tests.create_user('a@test.local') as uid_a \gset
select tests.create_user('b@test.local') as uid_b \gset

select tests.create_exercise(:'uid_a', 'Press inclinado', 'reps_weight', array['chest']) as inc \gset
select tests.create_exercise(:'uid_a', 'Remo con barra', 'reps_weight', array['lats', 'middle back']) as row_ex \gset
select tests.create_exercise(:'uid_a', 'Plancha', 'duration', array['abdominals']) as plank \gset
select tests.create_exercise(:'uid_a', 'Sin músculos', 'reps_weight') as nomus \gset
select tests.create_exercise(:'uid_a', 'Efímero', 'reps_weight', array['calves']) as gone \gset
update public.exercises set secondary_muscles = array['triceps', 'shoulders'] where id = :'inc';
update public.exercises set secondary_muscles = array['biceps'] where id = :'row_ex';

-- semana ISO del lunes 2026-11-02
select tests.create_session(:'uid_a', date '2026-11-02', 'completed') as s1 \gset
select tests.create_session(:'uid_a', date '2026-11-04', 'completed') as s2 \gset
select tests.create_session(:'uid_a', date '2026-11-05', 'planned') as s_plan \gset
select tests.create_session(:'uid_a', date '2026-11-09', 'completed') as s3 \gset

select tests.add_session_exercise(:'s1', :'inc') as x_inc1 \gset
select tests.add_session_set(:'x_inc1', 8, 60);
select tests.add_session_set(:'x_inc1', 8, 60);
select tests.add_session_set(:'x_inc1', 8, 60);
select tests.add_session_exercise(:'s1', :'row_ex') as x_row \gset
select tests.add_session_set(:'x_row', 8, 50);
select tests.add_session_exercise(:'s1', :'plank') as x_plank \gset
select tests.add_session_set(:'x_plank', null, null, 60);
select tests.add_session_exercise(:'s1', :'nomus') as x_nomus \gset
select tests.add_session_set(:'x_nomus', 10, 20);

select tests.add_session_exercise(:'s2', :'inc') as x_inc2 \gset
select tests.add_session_set(:'x_inc2', 8, 62.5);
select tests.add_session_set(:'x_inc2', 8, 62.5);
-- esfuerzo: una serie muy liviana (RPE 4, RIR 6) no cuenta; RPE 5 y sin esfuerzo sí
select tests.add_session_set(:'x_inc2', 8, 62.5);
select tests.add_session_set(:'x_inc2', 8, 62.5);
update public.session_sets set effort_rpe = 4 where session_exercise_id = :'x_inc2' and position = 3;
update public.session_sets set effort_rpe = 5 where session_exercise_id = :'x_inc2' and position = 4;

select tests.add_session_exercise(:'s_plan', :'inc') as x_plan \gset
select tests.add_session_set(:'x_plan', 8, 60);

select tests.add_session_exercise(:'s3', :'gone') as x_gone \gset
select tests.add_session_set(:'x_gone', 12, 40);
select tests.add_session_set(:'x_gone', 12, 40);

create function pg_temp.vol(p_week date, p_muscle text) returns text language sql as $$
  select direct_sets || '/' || indirect_sets || '/' || cardinality(days) || '/' || cardinality(direct_days) || '/' || cardinality(session_ids)
  from public.muscle_volume(date '2026-10-26', date '2026-11-30') where week_start = p_week and muscle = p_muscle
$$;
grant execute on function pg_temp.vol(date, text) to public;

-- instantánea -----------------------------------------------------------------------------------------------------
select is(
  (select primary_muscles::text || secondary_muscles::text from public.session_exercises where id = :'x_inc1'),
  '{chest}{triceps,shoulders}', 'FR-002: el alta copia los músculos del ejercicio'
);
select is(
  (select primary_muscles::text || secondary_muscles::text from public.session_exercises where id = :'x_nomus'),
  '{}{}', 'un ejercicio sin músculos queda con listas vacías'
);

-- edición posterior del catálogo y baja del ejercicio no cambian semanas registradas
update public.exercises set primary_muscles = array['quadriceps'], secondary_muscles = '{}' where id = :'inc';
select is(
  (select primary_muscles::text from public.session_exercises where id = :'x_inc1'),
  '{chest}', 'FR-006: editar el catálogo no cambia la semana ya registrada'
);
delete from public.exercises where id = :'gone';
select is(
  (select exercise_id::text from public.session_exercises where id = :'x_gone'), null,
  'el ejercicio eliminado deja la fila con exercise_id nulo'
);

select tests.authenticate_as(:'uid_a');

-- conteo (semana del 2026-11-02): pecho = 3 + 3 (la serie RPE 4 no cuenta) = 6 directas; en 2 días
select is(pg_temp.vol(date '2026-11-02', 'chest'), '6/0/2/2/2', 'FR-001: series directas del músculo primario');
select is(pg_temp.vol(date '2026-11-02', 'triceps'), '0/6/2/0/2', 'series indirectas del músculo secundario (solo días con series indirectas)');
select is(pg_temp.vol(date '2026-11-02', 'shoulders'), '0/6/2/0/2', 'cada músculo secundario cuenta por separado');
select is(pg_temp.vol(date '2026-11-02', 'lats'), '1/0/1/1/1', 'dos músculos primarios: cada uno suma una serie directa');
select is(pg_temp.vol(date '2026-11-02', 'middle back'), '1/0/1/1/1', 'el segundo músculo primario también suma');
select is(pg_temp.vol(date '2026-11-02', 'biceps'), '0/1/1/0/1', 'indirecta de remo en bíceps');
select is(pg_temp.vol(date '2026-11-02', 'abdominals'), null, 'FR-003: un ejercicio por duración no cuenta como serie de fuerza');
select is(
  (select count(*) from public.muscle_volume(date '2026-10-26', date '2026-11-30') where week_start = date '2026-11-02' and muscle = 'quadriceps'),
  0::bigint, 'el cambio del catálogo (cuádriceps) no aparece en la semana pasada'
);
select is(pg_temp.vol(date '2026-11-09', 'calves'), '2/0/1/1/1', 'un ejercicio eliminado se sigue contando por su instantánea');
select is(
  (select count(*) from public.muscle_volume(date '2026-10-26', date '2026-11-30') where week_start = date '2026-11-02' and direct_sets > 0 and muscle = 'chest' and cardinality(session_ids) = 3),
  0::bigint, 'FR-003: la sesión planificada no cuenta'
);

-- semanas ----------------------------------------------------------------------------------------------------------
select is(
  (select sessions || '/' || sets_without_muscle || '/' || light_sets from public.muscle_volume_weeks(date '2026-10-26', date '2026-11-30') where week_start = date '2026-11-02'),
  '2/1/1', 'FR-007: 2 sesiones realizadas, 1 serie sin músculos y 1 serie liviana sin contar'
);
select is(
  (select count(*) from public.muscle_volume_weeks(date '2026-10-26', date '2026-11-30')),
  2::bigint, 'solo aparecen semanas con sesiones realizadas'
);
select throws_ok(
  $$ select * from public.muscle_volume(date '2025-01-01', date '2026-11-30') $$, '22023', 'invalid_volume:range:from_date', 'el rango máximo es de 52 semanas'
);

-- aislamiento y permisos -------------------------------------------------------------------------------------------
select tests.clear_authentication();
select tests.authenticate_as(:'uid_b');
select is((select count(*) from public.muscle_volume(date '2026-10-26', date '2026-11-30')), 0::bigint, 'FR-009: otra cuenta no ve el volumen de A');
select tests.clear_authentication();
select throws_like(
  $$ select * from public.muscle_volume(date '2026-10-26', date '2026-11-30') $$, 'session_expired%', 'sin sesión no lee nada'
);
select ok(
  not has_function_privilege('anon', 'public.muscle_volume(date, date)', 'execute')
    and not has_function_privilege('anon', 'public.muscle_volume_weeks(date, date)', 'execute')
    and has_function_privilege('authenticated', 'public.muscle_volume(date, date)', 'execute'),
  'solo las cuentas autenticadas ejecutan las lecturas'
);

select * from finish();
rollback;
