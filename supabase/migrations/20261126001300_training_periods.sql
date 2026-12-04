-- Spec 033: períodos de descarga o pausa y avisos de estancamiento descartados.
--
-- `training_periods` lo marca la persona (semana de descarga, vacaciones, lesión, pausa) para que ese tiempo no cuente
-- como estancamiento; la spec 035 (adherencia) lo reutiliza. La detección en sí no se guarda nunca: se calcula en el
-- cliente con el historial. Lo único que se persiste son estas marcas de la persona.
--
-- `stagnation_dismissals.exercise_id` usa `on delete set null` (Principio II: borrar un ejercicio nunca arrastra datos);
-- una fila huérfana no tiene efecto y la aplicación la ignora.

create table public.training_periods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  start_date date not null,
  end_date date not null,
  note text,
  client_request_id uuid not null,
  created_at timestamptz not null default now(),
  constraint training_periods_kind_check check (kind in ('deload', 'pause')),
  constraint training_periods_dates_check check (end_date >= start_date and end_date - start_date <= 89),
  constraint training_periods_note_check check (note is null or (char_length(note) between 1 and 200 and note = btrim(note))),
  constraint training_periods_request_key unique (user_id, client_request_id)
);

create index training_periods_user_dates on public.training_periods (user_id, start_date);

create table public.stagnation_dismissals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  exercise_id uuid references public.exercises (id) on delete set null,
  session_count integer not null,
  dismissed_at timestamptz not null default now(),
  last_request_id uuid not null,
  constraint stagnation_dismissals_count_check check (session_count between 0 and 100000)
);

create unique index stagnation_dismissals_key on public.stagnation_dismissals (user_id, exercise_id)
  where exercise_id is not null;

alter table public.training_periods enable row level security;
alter table public.stagnation_dismissals enable row level security;
revoke all on public.training_periods, public.stagnation_dismissals from anon, authenticated;
grant all on public.training_periods, public.stagnation_dismissals to service_role;
grant select on public.training_periods, public.stagnation_dismissals to authenticated;

create policy training_periods_select_own on public.training_periods
  for select to authenticated
  using (user_id = (select auth.uid()) and (select private.is_session_fresh()));

create policy stagnation_dismissals_select_own on public.stagnation_dismissals
  for select to authenticated
  using (user_id = (select auth.uid()) and (select private.is_session_fresh()));

create function public.save_training_period(
  kind text,
  start_date date,
  end_date date,
  note text,
  request_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_user uuid := auth.uid();
  v_id uuid;
  v_note text := nullif(btrim(note), '');
begin
  if v_user is null or not private.is_session_fresh() then
    raise exception 'session_expired: la sesion vencio' using errcode = '42501';
  end if;
  if request_id is null then
    raise exception 'invalid_period:request_required:request_id' using errcode = '22023';
  end if;

  select p.id into v_id from public.training_periods p where p.user_id = v_user and p.client_request_id = request_id;
  if v_id is not null then
    return v_id;
  end if;

  if kind is null or kind not in ('deload', 'pause') then
    raise exception 'invalid_period:invalid_kind:kind' using errcode = '22023';
  end if;
  if start_date is null then
    raise exception 'invalid_period:required:start_date' using errcode = '22023';
  end if;
  if end_date is null then
    raise exception 'invalid_period:required:end_date' using errcode = '22023';
  end if;
  if end_date < start_date then
    raise exception 'invalid_period:range_inverted:end_date' using errcode = '22023';
  end if;
  if end_date - start_date > 89 then
    raise exception 'invalid_period:too_long:end_date' using errcode = '22023';
  end if;
  if v_note is not null and char_length(v_note) > 200 then
    raise exception 'invalid_period:too_long:note' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.training_periods p
    where p.user_id = v_user and p.kind = save_training_period.kind
      and p.start_date <= save_training_period.end_date and p.end_date >= save_training_period.start_date
  ) then
    raise exception 'invalid_period:overlap:start_date' using errcode = '22023';
  end if;

  insert into public.training_periods (user_id, kind, start_date, end_date, note, client_request_id)
  values (v_user, kind, start_date, end_date, v_note, request_id)
  returning id into v_id;
  return v_id;
end
$$;

create function public.delete_training_period(id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_user uuid := auth.uid();
begin
  if v_user is null or not private.is_session_fresh() then
    raise exception 'session_expired: la sesion vencio' using errcode = '42501';
  end if;
  delete from public.training_periods p where p.id = delete_training_period.id and p.user_id = v_user;
  if not found then
    raise exception 'invalid_period:not_found:id' using errcode = '22023';
  end if;
end
$$;

create function public.dismiss_stagnation(exercise_id uuid, session_count integer, request_id uuid)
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
    raise exception 'invalid_period:request_required:request_id' using errcode = '22023';
  end if;
  if exercise_id is null then
    raise exception 'invalid_period:required:exercise_id' using errcode = '22023';
  end if;

  select d.last_request_id into v_last from public.stagnation_dismissals d
  where d.user_id = v_user and d.exercise_id = dismiss_stagnation.exercise_id;
  if v_last is not null and v_last = request_id then
    return jsonb_build_object('saved', true, 'repeated', true);
  end if;

  if session_count is null or session_count < 0 or session_count > 100000 then
    raise exception 'invalid_period:out_of_range:session_count' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.exercises e where e.id = dismiss_stagnation.exercise_id and (e.user_id is null or e.user_id = v_user)
  ) then
    raise exception 'invalid_period:not_found:exercise_id' using errcode = '22023';
  end if;

  insert into public.stagnation_dismissals (user_id, exercise_id, session_count, last_request_id)
  values (v_user, exercise_id, session_count, request_id)
  on conflict (user_id, exercise_id) where exercise_id is not null do update set
    session_count = excluded.session_count,
    dismissed_at = now(),
    last_request_id = excluded.last_request_id;
  return jsonb_build_object('saved', true, 'repeated', false);
end
$$;

revoke all on function public.save_training_period(text, date, date, text, uuid) from public, anon;
revoke all on function public.delete_training_period(uuid) from public, anon;
revoke all on function public.dismiss_stagnation(uuid, integer, uuid) from public, anon;
grant execute on function public.save_training_period(text, date, date, text, uuid) to authenticated;
grant execute on function public.delete_training_period(uuid) to authenticated;
grant execute on function public.dismiss_stagnation(uuid, integer, uuid) to authenticated;
