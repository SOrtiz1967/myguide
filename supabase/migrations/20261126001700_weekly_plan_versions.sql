-- Spec 035: adherencia. El plan semanal (spec 018) solo guardaba el estado actual, así que cambiarlo habría reescrito
-- semanas pasadas. Cada cambio agrega ahora una versión inmutable; cada semana se calcula con la vigente en cada día.
-- El pasado anterior a esta migración no se reconstruye: la primera versión rige desde hoy.

create table public.weekly_plan_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  effective_from date not null,
  -- {"1": {"routine_name": "...", "planned_sets": 12}, ...} con una clave por día ISO que tiene rutina.
  days jsonb not null,
  created_at timestamptz not null default clock_timestamp()
);

create index weekly_plan_versions_user on public.weekly_plan_versions (user_id, effective_from, created_at);

alter table public.weekly_plan_versions enable row level security;
revoke all on public.weekly_plan_versions from anon, authenticated;
grant all on public.weekly_plan_versions to service_role;
grant select on public.weekly_plan_versions to authenticated;

create policy weekly_plan_versions_select_own on public.weekly_plan_versions
  for select to authenticated
  using (user_id = (select auth.uid()) and (select private.is_session_fresh()));

create function private.snapshot_weekly_plan(p_user uuid) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_zone text;
  v_days jsonb;
begin
  -- Al eliminar la cuenta la cascada vacía el plan: no hay nada que versionar.
  if not exists (select 1 from auth.users u where u.id = p_user) then
    return;
  end if;
  select p.timezone into v_zone from public.profiles p where p.user_id = p_user;
  select coalesce(jsonb_object_agg(d.weekday::text, jsonb_build_object(
           'routine_name', d.routine_name,
           'planned_sets', (select coalesce(sum(r.sets), 0) from public.routine_exercises r where r.routine_id = d.routine_id)
         )), '{}'::jsonb)
    into v_days
  from public.weekly_plan_days d
  where d.user_id = p_user;
  insert into public.weekly_plan_versions (user_id, effective_from, days)
  values (p_user, (now() at time zone coalesce(v_zone, 'UTC'))::date, v_days);
end
$$;

create function private.record_weekly_plan_version() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.snapshot_weekly_plan(coalesce(new.user_id, old.user_id));
  return null;
end
$$;

revoke all on function private.snapshot_weekly_plan(uuid) from public, anon, authenticated;
revoke all on function private.record_weekly_plan_version() from public, anon, authenticated;

create trigger weekly_plan_days_versions
  after insert or update or delete on public.weekly_plan_days
  for each row execute function private.record_weekly_plan_version();

select private.snapshot_weekly_plan(d.user_id) from (select distinct user_id from public.weekly_plan_days) d;

-- Planificado y realizado por semana ISO. Reglas (se muestran en pantalla):
--  * planificado: los días con rutina en la versión vigente de cada fecha, más las sesiones con plan agendadas que
--    siguen pendientes en otros días. Sin plan semanal, las sesiones con plan de la semana.
--  * una sesión cancelada saca ese día del total (no es un incumplimiento);
--  * realizado: sesiones completadas con plan (de cualquier día de la semana); las sin plan se cuentan aparte;
--  * los días marcados como pausa (spec 033) no cuentan.
create function public.adherence_weeks(from_date date, to_date date)
returns table (
  week_start date,
  planned integer,
  completed integer,
  planned_sets integer,
  completed_sets integer,
  extra_sessions integer,
  cancelled integer,
  strength_sessions integer,
  paused_days integer,
  has_plan_version boolean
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
  if from_date is null or to_date is null or from_date > to_date or to_date - from_date > 370 then
    raise exception 'invalid_adherence:range:from_date' using errcode = '22023';
  end if;

  return query
  with days as (
    select g::date as d, date_trunc('week', g)::date as wk,
      exists (select 1 from public.training_periods p
              where p.user_id = v_user and p.kind = 'pause' and g::date between p.start_date and p.end_date) as paused
    from generate_series(date_trunc('week', from_date::timestamp), date_trunc('week', to_date::timestamp) + interval '6 days', interval '1 day') g
  ),
  plan as (
    select days.d, days.wk, days.paused, v.days is not null as versioned,
           v.days -> extract(isodow from days.d)::int::text as entry
    from days
    left join lateral (
      select w.days from public.weekly_plan_versions w
      where w.user_id = v_user and w.effective_from <= days.d
      order by w.effective_from desc, w.created_at desc
      limit 1
    ) v on true
  ),
  sessions as (
    select s.id, s.session_date as d, date_trunc('week', s.session_date::timestamp)::date as wk, s.status, s.has_plan,
      (select count(*) from public.session_sets t where t.session_id = s.id) as sets,
      exists (select 1 from public.session_sets t where t.session_id = s.id and t.reps is not null) as strength,
      (select coalesce(sum(i.sets), 0) from public.session_plan_items i where i.session_id = s.id) as plan_sets
    from public.workout_sessions s
    where s.user_id = v_user
      and s.session_date between date_trunc('week', from_date::timestamp)::date and date_trunc('week', to_date::timestamp)::date + 6
      and not exists (select 1 from public.training_periods p
                      where p.user_id = v_user and p.kind = 'pause' and s.session_date between p.start_date and p.end_date)
  ),
  weekly as (
    select plan.wk,
      bool_or(plan.versioned) as versioned,
      count(*) filter (where plan.paused) as paused_days,
      count(*) filter (where plan.entry is not null and not plan.paused
        and not exists (select 1 from sessions c where c.d = plan.d and c.status = 'cancelled' and c.has_plan)) as plan_days,
      coalesce(sum((plan.entry ->> 'planned_sets')::int) filter (where plan.entry is not null and not plan.paused
        and not exists (select 1 from sessions c where c.d = plan.d and c.status = 'cancelled' and c.has_plan)), 0) as plan_sets,
      count(*) filter (where plan.entry is not null) as any_plan_days
    from plan group by plan.wk
  )
  select
    w.wk,
    (case
      when w.any_plan_days > 0 then
        w.plan_days + (select count(*) from sessions s join plan p on p.d = s.d
                       where s.wk = w.wk and s.has_plan and s.status in ('planned', 'in_progress') and p.entry is null)
      else (select count(*) from sessions s where s.wk = w.wk and s.has_plan and s.status <> 'cancelled')
    end)::integer,
    (select count(*) from sessions s where s.wk = w.wk and s.has_plan and s.status = 'completed')::integer,
    (case
      when w.any_plan_days > 0 then w.plan_sets
      else (select coalesce(sum(s.plan_sets), 0) from sessions s where s.wk = w.wk and s.has_plan and s.status <> 'cancelled')
    end)::integer,
    (select coalesce(sum(s.sets), 0) from sessions s where s.wk = w.wk and s.status = 'completed')::integer,
    (select count(*) from sessions s where s.wk = w.wk and not s.has_plan and s.status = 'completed')::integer,
    (select count(*) from sessions s where s.wk = w.wk and s.has_plan and s.status = 'cancelled')::integer,
    (select count(*) from sessions s where s.wk = w.wk and s.status = 'completed' and s.strength)::integer,
    w.paused_days::integer,
    w.versioned
  from weekly w
  order by w.wk;
end
$$;

revoke all on function public.adherence_weeks(date, date) from public, anon;
grant execute on function public.adherence_weeks(date, date) to authenticated;
