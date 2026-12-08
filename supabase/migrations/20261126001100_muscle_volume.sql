-- Spec 031: volumen por grupo muscular.
--
-- La sesión guardaba el nombre y el tipo de medición del ejercicio pero no sus músculos. Para que una semana cerrada no
-- cambie si luego se edita el catálogo, `session_exercises` guarda una instantánea de los músculos. Un disparador la
-- llena en el alta y un relleno único cubre lo ya registrado (con los músculos actuales del ejercicio: es la única
-- información que existe; una fila cuyo ejercicio ya se eliminó queda sin grupo).
--
-- Las dos lecturas solo leen. La ponderación de las series indirectas, la agrupación de músculos, la comparación y los
-- textos los resuelve la aplicación para poder cambiarlos sin migración.

alter table public.session_exercises
  add column primary_muscles text[] not null default '{}',
  add column secondary_muscles text[] not null default '{}';

alter table public.session_exercises
  add constraint session_exercises_primary_muscles_check check (cardinality(primary_muscles) <= 5),
  add constraint session_exercises_secondary_muscles_check check (cardinality(secondary_muscles) <= 10);

create function private.snapshot_session_exercise_muscles() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.exercise_id is not null and cardinality(new.primary_muscles) = 0 and cardinality(new.secondary_muscles) = 0 then
    select e.primary_muscles, e.secondary_muscles
      into new.primary_muscles, new.secondary_muscles
    from public.exercises e
    where e.id = new.exercise_id;
    new.primary_muscles := coalesce(new.primary_muscles, '{}');
    new.secondary_muscles := coalesce(new.secondary_muscles, '{}');
  end if;
  return new;
end;
$$;

create trigger session_exercises_snapshot_muscles
  before insert on public.session_exercises
  for each row execute function private.snapshot_session_exercise_muscles();

-- Relleno único: usa los músculos actuales del ejercicio.
update public.session_exercises x
set primary_muscles = e.primary_muscles,
    secondary_muscles = e.secondary_muscles
from public.exercises e
where e.id = x.exercise_id;

-- Una serie cuenta si es de fuerza (repeticiones) y, cuando tiene esfuerzo cargado, si no es muy liviana:
-- RIR mayor que 5 (RPE menor que 5) no se cuenta (product heuristic de la spec 031). Sin esfuerzo, cuenta.
create function private.counts_as_volume_set(p_effort_rpe numeric) returns boolean
language sql
immutable
set search_path = ''
as $$ select p_effort_rpe is null or p_effort_rpe >= 5 $$;

-- Series por semana ISO (lunes a domingo, sobre `session_date`) y músculo, solo de sesiones realizadas.
-- Directa para cada músculo primario del ejercicio, indirecta para cada secundario. Devuelve los días y las sesiones
-- (no su cantidad) para que la aplicación pueda unir varios músculos en un grupo sin contar dos veces el mismo día.
create function public.muscle_volume(from_date date, to_date date)
returns table (
  week_start date,
  muscle text,
  direct_sets integer,
  indirect_sets integer,
  days date[],
  direct_days date[],
  session_ids uuid[],
  direct_session_ids uuid[]
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null or not private.is_session_fresh() then
    raise exception 'session_expired: la sesion vencio' using errcode = '42501';
  end if;
  if from_date is null or to_date is null or from_date > to_date or to_date - from_date > 364 then
    raise exception 'invalid_volume:range:from_date' using errcode = '22023';
  end if;

  return query
  with sets as (
    select
      date_trunc('week', s.session_date)::date as wk,
      s.id as session_id,
      s.session_date,
      x.id as exercise_id,
      x.primary_muscles,
      x.secondary_muscles
    from public.session_sets t
    join public.session_exercises x on x.id = t.session_exercise_id
    join public.workout_sessions s on s.id = t.session_id
    where t.user_id = v_user
      and s.user_id = v_user
      and s.status = 'completed'
      and s.session_date between from_date and to_date
      and x.measurement_type in ('reps_weight', 'reps_bodyweight')
      and private.counts_as_volume_set(t.effort_rpe)
  ),
  expanded as (
    select sets.wk, sets.session_id, sets.session_date, u.muscle, true as is_direct
    from sets, unnest(sets.primary_muscles) as u(muscle)
    union all
    select sets.wk, sets.session_id, sets.session_date, u.muscle, false
    from sets, unnest(sets.secondary_muscles) as u(muscle)
  )
  select
    e.wk,
    e.muscle,
    (count(*) filter (where e.is_direct))::integer,
    (count(*) filter (where not e.is_direct))::integer,
    array_agg(distinct e.session_date order by e.session_date),
    coalesce(array_agg(distinct e.session_date order by e.session_date) filter (where e.is_direct), '{}'),
    array_agg(distinct e.session_id),
    coalesce(array_agg(distinct e.session_id) filter (where e.is_direct), '{}')
  from expanded e
  group by e.wk, e.muscle
  order by e.wk, e.muscle;
end
$$;

revoke all on function public.muscle_volume(date, date) from public, anon;
grant execute on function public.muscle_volume(date, date) to authenticated;

-- Semanas con sesiones realizadas, para distinguir «0 series» de «sin datos»; las series sin músculos cargados y las
-- que no se cuentan por ser muy livianas (RIR mayor que 5).
create function public.muscle_volume_weeks(from_date date, to_date date)
returns table (
  week_start date,
  sessions smallint,
  sets_without_muscle integer,
  light_sets integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null or not private.is_session_fresh() then
    raise exception 'session_expired: la sesion vencio' using errcode = '42501';
  end if;
  if from_date is null or to_date is null or from_date > to_date or to_date - from_date > 364 then
    raise exception 'invalid_volume:range:from_date' using errcode = '22023';
  end if;

  return query
  select
    date_trunc('week', s.session_date)::date,
    count(distinct s.id)::smallint,
    (count(t.id) filter (
      where x.measurement_type in ('reps_weight', 'reps_bodyweight')
        and private.counts_as_volume_set(t.effort_rpe)
        and cardinality(x.primary_muscles) = 0 and cardinality(x.secondary_muscles) = 0
    ))::integer,
    (count(t.id) filter (
      where x.measurement_type in ('reps_weight', 'reps_bodyweight')
        and not private.counts_as_volume_set(t.effort_rpe)
    ))::integer
  from public.workout_sessions s
  left join public.session_exercises x on x.session_id = s.id
  left join public.session_sets t on t.session_exercise_id = x.id
  where s.user_id = v_user
    and s.status = 'completed'
    and s.session_date between from_date and to_date
  group by 1
  order by 1;
end
$$;

revoke all on function public.muscle_volume_weeks(date, date) from public, anon;
grant execute on function public.muscle_volume_weeks(date, date) to authenticated;
