-- Spec 030: criterio de progresión por persona y ejercicio (rango de repeticiones, incremento de carga, activación).
-- Es una preferencia, no un dato registrado: una fila por persona y ejercicio que se actualiza. La sugerencia en sí no se
-- guarda nunca (se calcula en el cliente con el historial). El cliente solo lee; la escritura es `save_progression_setting`.
--
-- `exercise_id` usa `on delete set null` (Principio II: borrar un ejercicio nunca arrastra datos). Una fila huérfana no
-- tiene efecto y la aplicación la ignora.

create table public.exercise_progression_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  exercise_id uuid references public.exercises (id) on delete set null,
  rep_min smallint not null,
  rep_max smallint not null,
  increment_kg numeric(4, 2) not null,
  enabled boolean not null default true,
  last_request_id uuid not null,
  updated_at timestamptz not null default now(),
  constraint exercise_progression_reps_check check (rep_min >= 1 and rep_min < rep_max and rep_max <= 50),
  constraint exercise_progression_increment_check check (
    increment_kg between 0 and 20 and (increment_kg * 4) = trunc(increment_kg * 4)
  )
);

create unique index exercise_progression_settings_key on public.exercise_progression_settings (user_id, exercise_id)
  where exercise_id is not null;

alter table public.exercise_progression_settings enable row level security;
revoke all on public.exercise_progression_settings from anon, authenticated;
grant all on public.exercise_progression_settings to service_role;
grant select on public.exercise_progression_settings to authenticated;

create policy exercise_progression_settings_select_own on public.exercise_progression_settings
  for select to authenticated
  using (user_id = (select auth.uid()) and (select private.is_session_fresh()));

create function public.save_progression_setting(
  exercise_id uuid,
  rep_min smallint,
  rep_max smallint,
  increment_kg numeric,
  enabled boolean,
  request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_user uuid := auth.uid();
  v_last uuid;
begin
  if v_user is null or not private.is_session_fresh() then
    raise exception 'session_expired: la sesion vencio' using errcode = '42501';
  end if;
  if request_id is null then
    raise exception 'invalid_progression:request_required:request_id' using errcode = '22023';
  end if;
  if exercise_id is null then
    raise exception 'invalid_progression:required:exercise_id' using errcode = '22023';
  end if;

  select s.last_request_id into v_last
  from public.exercise_progression_settings s
  where s.user_id = v_user and s.exercise_id = save_progression_setting.exercise_id;
  if v_last is not null and v_last = request_id then
    return jsonb_build_object('saved', true, 'repeated', true);
  end if;

  if rep_min is null or rep_max is null or rep_min < 1 or rep_max > 50 then
    raise exception 'invalid_progression:out_of_range:reps' using errcode = '22023';
  end if;
  if rep_min >= rep_max then
    raise exception 'invalid_progression:range_inverted:reps' using errcode = '22023';
  end if;
  if increment_kg is null or increment_kg < 0 or increment_kg > 20 or (increment_kg * 4) <> trunc(increment_kg * 4) then
    raise exception 'invalid_progression:out_of_range:increment_kg' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.exercises e
    where e.id = save_progression_setting.exercise_id and (e.user_id is null or e.user_id = v_user)
  ) then
    raise exception 'invalid_progression:not_found:exercise_id' using errcode = '22023';
  end if;

  insert into public.exercise_progression_settings (
    user_id, exercise_id, rep_min, rep_max, increment_kg, enabled, last_request_id, updated_at
  )
  values (v_user, exercise_id, rep_min, rep_max, increment_kg, coalesce(enabled, true), request_id, now())
  on conflict (user_id, exercise_id) where exercise_id is not null do update set
    rep_min = excluded.rep_min,
    rep_max = excluded.rep_max,
    increment_kg = excluded.increment_kg,
    enabled = excluded.enabled,
    last_request_id = excluded.last_request_id,
    updated_at = excluded.updated_at;

  return jsonb_build_object('saved', true, 'repeated', false);
end
$$;

revoke all on function public.save_progression_setting(uuid, smallint, smallint, numeric, boolean, uuid) from public, anon;
grant execute on function public.save_progression_setting(uuid, smallint, smallint, numeric, boolean, uuid) to authenticated;
