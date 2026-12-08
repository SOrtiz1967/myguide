-- Spec 032: récords personales. Son una lectura derivada del historial de series, no una tabla: la sesión realizada solo
-- cambia por corrección explícita, así que recalcular siempre da el mismo resultado, no duplica nada y se corrige solo
-- cuando se corrige o elimina el registro original.
--
-- Por tipo (y rango o peso) se toma el mejor valor de cada sesión y se lo compara con el máximo de las sesiones
-- anteriores. Hay evento cuando lo supera (un valor igual no es récord). El primer evento de cada tipo es el punto de
-- partida (`is_baseline`): no hay contra qué compararlo. Dos series que baten el récord en la misma sesión dan un solo
-- evento por tipo. El 1RM estimado usa Epley y solo series de 1 a 10 repeticiones.

create function public.exercise_records(exercise_id uuid)
returns table (
  record_type text,
  rep_range text,
  value numeric,
  weight_kg numeric,
  reps integer,
  session_id uuid,
  session_date date,
  set_position integer,
  is_baseline boolean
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

  return query
  with sessions as (
    select s.id, s.session_date, s.created_at
    from public.workout_sessions s
    where s.user_id = v_user and s.status = 'completed'
      and exists (
        select 1 from public.session_exercises x
        where x.session_id = s.id and x.exercise_id = exercise_records.exercise_id
      )
    order by s.session_date desc, s.created_at desc, s.id desc
    limit 2000
  ),
  ordered as (
    select s.*, row_number() over (order by s.session_date, s.created_at, s.id) as ord from sessions s
  ),
  sets as (
    select o.id as sid, o.session_date as sdate, o.ord, x.measurement_type as mtype,
           t.position as pos, t.reps as r, t.weight_kg as w, t.duration_s as dur, t.distance_km as dist
    from ordered o
    join public.session_exercises x on x.session_id = o.id and x.exercise_id = exercise_records.exercise_id
    join public.session_sets t on t.session_exercise_id = x.id
    where t.user_id = v_user
  ),
  cand as (
    select 'max_weight'::text as rtype, null::text as rrange, null::numeric as pkey, sid, sdate, ord, w as val, w, r, pos
    from sets where mtype in ('reps_weight', 'reps_bodyweight') and w > 0 and r >= 1
    union all
    select 'reps_at_weight', null, coalesce(w, -1), sid, sdate, ord, r::numeric, w, r, pos
    from sets where mtype in ('reps_weight', 'reps_bodyweight') and r >= 1
    union all
    select 'best_set_volume', null, null, sid, sdate, ord, w * r, w, r, pos
    from sets where mtype in ('reps_weight', 'reps_bodyweight') and w > 0 and r >= 1
    union all
    select 'best_e1rm', null, null, sid, sdate, ord, round(w * (1 + r / 30.0), 2), w, r, pos
    from sets where mtype in ('reps_weight', 'reps_bodyweight') and w > 0 and r between 1 and 10
    union all
    select 'best_in_range', rg.label, null, sid, sdate, ord, w, w, r, pos
    from sets
    join (values ('1-5', 1, 5), ('6-10', 6, 10), ('11-15', 11, 15)) as rg(label, lo, hi) on r between rg.lo and rg.hi
    where mtype in ('reps_weight', 'reps_bodyweight') and w > 0
    union all
    select 'best_duration', null, null, sid, sdate, ord, dur::numeric, null, null, pos
    from sets where mtype in ('duration', 'distance_duration') and dur > 0
    union all
    select 'best_distance', null, null, sid, sdate, ord, dist, null, null, pos
    from sets where mtype = 'distance_duration' and dist > 0
  ),
  -- El mejor valor de cada sesión por tipo (y rango o peso); a igual valor, más repeticiones y la serie más temprana.
  best as (
    select distinct on (c.rtype, c.rrange, c.pkey, c.sid)
      c.rtype, c.rrange, c.pkey, c.sid, c.sdate, c.ord, c.val, c.w, c.r, c.pos
    from cand c
    order by c.rtype, c.rrange, c.pkey, c.sid, c.val desc, c.r desc nulls last, c.pos
  ),
  volume as (
    select 'best_session_volume'::text as rtype, null::text as rrange, null::numeric as pkey, sid, sdate, ord,
           sum(w * r) as val, null::numeric as w, null::integer as r, null::integer as pos
    from sets where mtype in ('reps_weight', 'reps_bodyweight') and w > 0 and r >= 1
    group by sid, sdate, ord
  ),
  per_session as (
    select * from best union all select * from volume
  ),
  scanned as (
    select p.*,
      max(p.val) over (
        partition by p.rtype, p.rrange, p.pkey order by p.ord rows between unbounded preceding and 1 preceding
      ) as prev
    from per_session p
  )
  select sc.rtype, sc.rrange, sc.val, sc.w, sc.r, sc.sid, sc.sdate, sc.pos, sc.prev is null
  from scanned sc
  where sc.prev is null or sc.val > sc.prev
  order by sc.ord, sc.rtype, sc.rrange nulls first, sc.val;
end
$$;

revoke all on function public.exercise_records(uuid) from public, anon;
grant execute on function public.exercise_records(uuid) to authenticated;
