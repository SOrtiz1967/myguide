-- Spec 034: chequeo opcional de cómo llegó la persona a una sesión y cómo salió. Una fila por sesión; todos los campos
-- son opcionales y un campo sin completar queda sin dato (nunca un valor intermedio). Las molestias y las notas son
-- datos de salud personales: texto acotado, solo de la persona, sin enviarse a ningún servicio externo.
--
-- El cliente solo lee; escribe con `save_session_check`. Un campo omitido no cambia lo guardado y un `null` explícito lo
-- borra; una fila sin ningún valor se elimina. El sueño registrado se lee de `daily_activity` (spec 007): no se pide de nuevo.

create table public.session_checks (
  session_id uuid primary key references public.workout_sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  pre_sleep smallint,
  pre_energy smallint,
  pre_fatigue smallint,
  pre_stress smallint,
  pre_aches text[],
  pre_note text,
  post_performance smallint,
  post_difficulty smallint,
  post_completed boolean,
  post_note text,
  last_request_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint session_checks_scales_check check (
    (pre_sleep is null or pre_sleep between 1 and 5)
    and (pre_energy is null or pre_energy between 1 and 5)
    and (pre_fatigue is null or pre_fatigue between 1 and 5)
    and (pre_stress is null or pre_stress between 1 and 5)
    and (post_performance is null or post_performance between 1 and 5)
    and (post_difficulty is null or post_difficulty between 1 and 5)
  ),
  constraint session_checks_aches_check check (
    pre_aches is null or (
      cardinality(pre_aches) between 1 and 5
      and pre_aches <@ array['neck', 'shoulders', 'elbows', 'wrists', 'upper_back', 'lower_back', 'hips', 'knees', 'ankles', 'other']::text[]
    )
  ),
  constraint session_checks_notes_check check (
    (pre_note is null or (char_length(pre_note) between 1 and 200 and pre_note = btrim(pre_note)))
    and (post_note is null or (char_length(post_note) between 1 and 200 and post_note = btrim(post_note)))
  )
);

create index session_checks_user on public.session_checks (user_id);

alter table public.session_checks enable row level security;
revoke all on public.session_checks from anon, authenticated;
grant all on public.session_checks to service_role;
grant select on public.session_checks to authenticated;

create policy session_checks_select_own on public.session_checks
  for select to authenticated
  using (user_id = (select auth.uid()) and (select private.is_session_fresh()));

-- Un valor de escala de un JSON: nulo si falta o es null; error si no es un entero de 1 a 5.
create function private.check_scale(p jsonb, p_key text, p_field text) returns smallint
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_value jsonb := p -> p_key;
begin
  if v_value is null or jsonb_typeof(v_value) = 'null' then
    return null;
  end if;
  if jsonb_typeof(v_value) <> 'number' or (v_value #>> '{}')::numeric <> trunc((v_value #>> '{}')::numeric)
     or (v_value #>> '{}')::numeric not between 1 and 5 then
    raise exception 'invalid_check:out_of_range:%', p_field using errcode = '22023';
  end if;
  return (v_value #>> '{}')::smallint;
end
$$;

-- Una nota de un JSON: recortada; nula si falta, es null o queda vacía; error si pasa de 200 caracteres.
create function private.check_note(p jsonb, p_key text, p_field text) returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_value jsonb := p -> p_key;
  v_text text;
begin
  if v_value is null or jsonb_typeof(v_value) = 'null' then
    return null;
  end if;
  if jsonb_typeof(v_value) <> 'string' then
    raise exception 'invalid_check:invalid_note:%', p_field using errcode = '22023';
  end if;
  v_text := nullif(btrim(v_value #>> '{}'), '');
  if v_text is not null and char_length(v_text) > 200 then
    raise exception 'invalid_check:too_long:%', p_field using errcode = '22023';
  end if;
  return v_text;
end
$$;

create function public.save_session_check(session_id uuid, pre jsonb, post jsonb, request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_user uuid := auth.uid();
  v_row public.session_checks%rowtype;
  v_exists boolean;
  v_aches text[];
  v_completed boolean;
begin
  if v_user is null or not private.is_session_fresh() then
    raise exception 'session_expired: la sesion vencio' using errcode = '42501';
  end if;
  if request_id is null then
    raise exception 'invalid_check:request_required:request_id' using errcode = '22023';
  end if;
  if not exists (select 1 from public.workout_sessions s where s.id = save_session_check.session_id and s.user_id = v_user) then
    raise exception 'invalid_check:not_found:session_id' using errcode = '22023';
  end if;
  if (pre is not null and jsonb_typeof(pre) <> 'object') or (post is not null and jsonb_typeof(post) <> 'object') then
    raise exception 'invalid_check:invalid_shape:pre' using errcode = '22023';
  end if;

  select * into v_row from public.session_checks c where c.session_id = save_session_check.session_id;
  v_exists := found;
  if v_exists and v_row.last_request_id = request_id then
    return jsonb_build_object('saved', true, 'repeated', true);
  end if;

  if pre is not null then
    if pre ? 'sleep' then v_row.pre_sleep := private.check_scale(pre, 'sleep', 'pre_sleep'); end if;
    if pre ? 'energy' then v_row.pre_energy := private.check_scale(pre, 'energy', 'pre_energy'); end if;
    if pre ? 'fatigue' then v_row.pre_fatigue := private.check_scale(pre, 'fatigue', 'pre_fatigue'); end if;
    if pre ? 'stress' then v_row.pre_stress := private.check_scale(pre, 'stress', 'pre_stress'); end if;
    if pre ? 'note' then v_row.pre_note := private.check_note(pre, 'note', 'pre_note'); end if;
    if pre ? 'aches' then
      if jsonb_typeof(pre -> 'aches') = 'null' then
        v_row.pre_aches := null;
      elsif jsonb_typeof(pre -> 'aches') <> 'array' then
        raise exception 'invalid_check:invalid_aches:pre_aches' using errcode = '22023';
      else
        select coalesce(array_agg(distinct a.value), '{}') into v_aches from jsonb_array_elements_text(pre -> 'aches') a(value);
        if cardinality(v_aches) > 5 then
          raise exception 'invalid_check:too_many:pre_aches' using errcode = '22023';
        end if;
        if not (v_aches <@ array['neck', 'shoulders', 'elbows', 'wrists', 'upper_back', 'lower_back', 'hips', 'knees', 'ankles', 'other']::text[]) then
          raise exception 'invalid_check:invalid_aches:pre_aches' using errcode = '22023';
        end if;
        v_row.pre_aches := nullif(v_aches, '{}');
      end if;
    end if;
  end if;

  if post is not null then
    if post ? 'performance' then v_row.post_performance := private.check_scale(post, 'performance', 'post_performance'); end if;
    if post ? 'difficulty' then v_row.post_difficulty := private.check_scale(post, 'difficulty', 'post_difficulty'); end if;
    if post ? 'note' then v_row.post_note := private.check_note(post, 'note', 'post_note'); end if;
    if post ? 'completed' then
      if jsonb_typeof(post -> 'completed') = 'null' then
        v_completed := null;
      elsif jsonb_typeof(post -> 'completed') = 'boolean' then
        v_completed := (post ->> 'completed')::boolean;
      else
        raise exception 'invalid_check:invalid_completed:post_completed' using errcode = '22023';
      end if;
      v_row.post_completed := v_completed;
    end if;
  end if;

  -- Una fila sin ningún valor no se guarda.
  if v_row.pre_sleep is null and v_row.pre_energy is null and v_row.pre_fatigue is null and v_row.pre_stress is null
     and v_row.pre_aches is null and v_row.pre_note is null and v_row.post_performance is null
     and v_row.post_difficulty is null and v_row.post_completed is null and v_row.post_note is null then
    delete from public.session_checks c where c.session_id = save_session_check.session_id;
    return jsonb_build_object('saved', true, 'repeated', false, 'empty', true);
  end if;

  insert into public.session_checks (
    session_id, user_id, pre_sleep, pre_energy, pre_fatigue, pre_stress, pre_aches, pre_note,
    post_performance, post_difficulty, post_completed, post_note, last_request_id
  )
  values (
    save_session_check.session_id, v_user, v_row.pre_sleep, v_row.pre_energy, v_row.pre_fatigue, v_row.pre_stress,
    v_row.pre_aches, v_row.pre_note, v_row.post_performance, v_row.post_difficulty, v_row.post_completed,
    v_row.post_note, request_id
  )
  on conflict (session_id) do update set
    pre_sleep = excluded.pre_sleep, pre_energy = excluded.pre_energy, pre_fatigue = excluded.pre_fatigue,
    pre_stress = excluded.pre_stress, pre_aches = excluded.pre_aches, pre_note = excluded.pre_note,
    post_performance = excluded.post_performance, post_difficulty = excluded.post_difficulty,
    post_completed = excluded.post_completed, post_note = excluded.post_note,
    last_request_id = excluded.last_request_id, updated_at = now();
  return jsonb_build_object('saved', true, 'repeated', false);
end
$$;

revoke all on function public.save_session_check(uuid, jsonb, jsonb, uuid) from public, anon;
grant execute on function public.save_session_check(uuid, jsonb, jsonb, uuid) to authenticated;
