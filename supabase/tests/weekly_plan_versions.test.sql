-- Spec 035: versiones del plan semanal y adherencia por semana — disparador, cambio de plan, canceladas, extras, pausas.
begin;
select plan(13);

delete from public.workout_sessions;
delete from public.routines;
delete from public.exercises;

select tests.create_user('a@test.local') as uid_a \gset
select tests.create_user('b@test.local') as uid_b \gset
select tests.create_exercise(:'uid_a', 'Press e2e', 'reps_weight') as ex \gset

-- versiones armadas a mano para fechas fijas: lunes y jueves desde el 2026-10-05; solo lunes desde el 2026-10-19.
insert into public.weekly_plan_versions (user_id, effective_from, days) values
  (:'uid_a', date '2026-10-05', '{"1":{"routine_name":"A","planned_sets":3},"4":{"routine_name":"B","planned_sets":3}}'),
  (:'uid_a', date '2026-10-19', '{"1":{"routine_name":"A","planned_sets":3}}');

create function pg_temp.done(p_user uuid, p_date date, p_status text, p_has_plan boolean) returns uuid language plpgsql as $$
declare v uuid;
begin
  v := tests.create_session(p_user, p_date, p_status);
  update public.workout_sessions set has_plan = p_has_plan where id = v;
  return v;
end $$;

-- semana 10-05: 2 planificadas, 2 realizadas (una con 2 series)
select pg_temp.done(:'uid_a', date '2026-10-05', 'completed', true) as s1 \gset
select tests.add_session_exercise(:'s1', :'ex') as x1 \gset
select tests.add_session_set(:'x1', 8, 60);
select tests.add_session_set(:'x1', 8, 60);
select pg_temp.done(:'uid_a', date '2026-10-09', 'completed', true);
-- semana 10-12: jueves cancelado (sale del total), lunes sin hacer, una extra
select pg_temp.done(:'uid_a', date '2026-10-15', 'cancelled', true);
select pg_temp.done(:'uid_a', date '2026-10-13', 'completed', false);
-- semana 10-19: plan nuevo (solo lunes), cumplida
select pg_temp.done(:'uid_a', date '2026-10-19', 'completed', true);
-- semana 10-26: pausa toda la semana
insert into public.training_periods (user_id, kind, start_date, end_date, client_request_id)
values (:'uid_a', 'pause', date '2026-10-26', date '2026-11-01', gen_random_uuid());

create function pg_temp.week(p date) returns text language sql as $$
  select planned || '/' || completed || '/' || planned_sets || '/' || completed_sets || '/' || extra_sessions || '/' || cancelled || '/' || paused_days
  from public.adherence_weeks(date '2026-09-28', date '2026-11-01') where week_start = p
$$;
grant execute on function pg_temp.week(date) to public;

select ok(
  not has_table_privilege('authenticated', 'public.weekly_plan_versions', 'insert')
    and not has_function_privilege('anon', 'public.adherence_weeks(date, date)', 'execute'),
  'el cliente no escribe versiones y anon no lee'
);

select tests.authenticate_as(:'uid_a');
select is(pg_temp.week(date '2026-10-05'), '2/2/6/2/0/0/0', 'FR-001/FR-002: planificadas, realizadas y series');
select is(pg_temp.week(date '2026-10-12'), '1/0/3/0/1/1/0', 'FR-012: la cancelada sale del total y la extra se cuenta aparte');
select is(pg_temp.week(date '2026-10-19'), '1/1/3/0/0/0/0', 'FR-004: cada semana usa el plan vigente');
select is(pg_temp.week(date '2026-10-26'), '0/0/0/0/0/0/7', 'FR-006: una pausa no cuenta');
select is(
  (select has_plan_version::text from public.adherence_weeks(date '2026-09-28', date '2026-11-01') where week_start = date '2026-09-28'),
  'false', 'una semana anterior a la primera versión no tiene plan registrado'
);
select is(
  (select strength_sessions from public.adherence_weeks(date '2026-10-05', date '2026-10-11')),
  1, 'sesiones de fuerza: las que tienen series con repeticiones'
);

-- el disparador versiona cada cambio del plan
select tests.clear_authentication();
select tests.create_routine(:'uid_a', 'Rutina e2e', array[:'ex'::uuid]) as r \gset
select tests.authenticate_as(:'uid_a');
select public.set_weekly_plan_day(2::smallint, :'r');
select is((select count(*) from public.weekly_plan_versions), 3::bigint, 'asignar un día agrega una versión');
select ok(
  (select days ? '2' from public.weekly_plan_versions order by created_at desc limit 1),
  'con el día asignado'
);
select public.set_weekly_plan_day(2::smallint, null);
select is((select count(*) from public.weekly_plan_versions), 4::bigint, 'quitar el día agrega otra, sin modificar las anteriores');
select is(pg_temp.week(date '2026-10-05'), '2/2/6/2/0/0/0', 'SC-002: cambiar el plan no modifica semanas cerradas');

select tests.clear_authentication();
select tests.authenticate_as(:'uid_b');
select is((select coalesce(sum(planned + completed), 0) from public.adherence_weeks(date '2026-09-28', date '2026-11-01')), 0::bigint, 'FR-009: otra cuenta no ve nada de A');
select tests.clear_authentication();
select lives_ok(format($$ delete from auth.users where id = %L $$, :'uid_a'), 'eliminar la cuenta no falla por el disparador');

select * from finish();
rollback;
