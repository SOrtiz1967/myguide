-- Spec 027 (FR-002, FR-005, FR-010, FR-011): historial del objetivo de macros (rangos de proteína, grasas e hidratos).
--
-- Mismo patrón que `energy_goals` (spec 004): una fila por CAMBIO, nunca se actualiza ni se borra (salvo la cascada
-- al eliminar la cuenta). El objetivo de un día D es la fila de `created_at` más reciente con `effective_from <= D`;
-- si sus valores son nulos, D no tiene objetivo de macros. La energía sigue siendo de `energy_goals`.
-- El cliente solo lee; la escritura es la función `set_macro_goal`.

create table public.macro_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- El «hoy» de la persona, fijado por el servidor.
  effective_from date not null,
  protein_min_g integer,
  protein_max_g integer,
  fat_min_g integer,
  fat_max_g integer,
  carbs_min_g integer,
  carbs_max_g integer,
  method text not null,
  -- Lo que se usó para calcular la propuesta (peso, altura, edad, objetivo, factor, sesiones y su base).
  inputs jsonb not null default '{}'::jsonb,
  client_request_id uuid not null,
  created_at timestamptz not null default now(),
  constraint macro_goals_method_check check (method in ('formula_015', 'manual')),
  constraint macro_goals_protein_check check (
    (protein_min_g is null and protein_max_g is null)
    or (protein_min_g between 30 and 400 and protein_max_g between 30 and 400 and protein_min_g <= protein_max_g)
  ),
  constraint macro_goals_fat_check check (
    (fat_min_g is null and fat_max_g is null)
    or (fat_min_g between 20 and 250 and fat_max_g between 20 and 250 and fat_min_g <= fat_max_g)
  ),
  constraint macro_goals_carbs_check check (
    (carbs_min_g is null and carbs_max_g is null)
    or (carbs_min_g between 0 and 900 and carbs_max_g between 0 and 900 and carbs_min_g <= carbs_max_g)
  ),
  -- O están todos los valores o ninguno: quitar el objetivo guarda una fila vacía.
  constraint macro_goals_all_or_none_check check (
    num_nonnulls(protein_min_g, fat_min_g, carbs_min_g) in (0, 3)
  ),
  constraint macro_goals_inputs_check check (jsonb_typeof(inputs) = 'object' and octet_length(inputs::text) <= 2048),
  constraint macro_goals_effective_from_check check (effective_from >= date '2000-01-01'),
  constraint macro_goals_request_key unique (user_id, client_request_id)
);

create index macro_goals_history_idx on public.macro_goals (user_id, created_at desc);

alter table public.macro_goals enable row level security;
revoke all on public.macro_goals from anon, authenticated;
grant all on public.macro_goals to service_role;
grant select on public.macro_goals to authenticated;

create policy macro_goals_select_own on public.macro_goals
  for select to authenticated
  using (user_id = (select auth.uid()) and (select private.is_session_fresh()));

-- Escritura -------------------------------------------------------------------------------------------------------
create function private.set_macro_goal_at(
  p_user uuid,
  p_protein_min integer,
  p_protein_max integer,
  p_fat_min integer,
  p_fat_max integer,
  p_carbs_min integer,
  p_carbs_max integer,
  p_method text,
  p_inputs jsonb,
  p_request uuid,
  p_now timestamptz,
  p_zone text
)
returns table (effective_from date, removed boolean)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_row public.macro_goals;
  v_today date;
  v_inputs jsonb := coalesce(p_inputs, '{}'::jsonb);
begin
  if p_request is null then
    raise exception 'invalid_macro_goal:request_required:request_id' using errcode = '22023';
  end if;

  select * into v_row from public.macro_goals g where g.user_id = p_user and g.client_request_id = p_request;
  if found then
    return query select v_row.effective_from, v_row.protein_min_g is null;
    return;
  end if;

  if num_nonnulls(p_protein_min, p_protein_max, p_fat_min, p_fat_max, p_carbs_min, p_carbs_max) not in (0, 6) then
    raise exception 'invalid_macro_goal:incomplete:macros' using errcode = '22023';
  end if;
  if p_method is null or p_method not in ('formula_015', 'manual') then
    raise exception 'invalid_macro_goal:invalid_value:method' using errcode = '22023';
  end if;
  if jsonb_typeof(v_inputs) <> 'object' or octet_length(v_inputs::text) > 2048 then
    raise exception 'invalid_macro_goal:invalid_value:inputs' using errcode = '22023';
  end if;

  if p_protein_min is not null then
    if p_protein_min > p_protein_max then
      raise exception 'invalid_macro_goal:range_inverted:protein' using errcode = '22023';
    end if;
    if p_protein_min not between 30 and 400 or p_protein_max not between 30 and 400 then
      raise exception 'invalid_macro_goal:out_of_range:protein' using errcode = '22023';
    end if;
    if p_fat_min > p_fat_max then
      raise exception 'invalid_macro_goal:range_inverted:fat' using errcode = '22023';
    end if;
    if p_fat_min not between 20 and 250 or p_fat_max not between 20 and 250 then
      raise exception 'invalid_macro_goal:out_of_range:fat' using errcode = '22023';
    end if;
    if p_carbs_min > p_carbs_max then
      raise exception 'invalid_macro_goal:range_inverted:carbs' using errcode = '22023';
    end if;
    if p_carbs_min not between 0 and 900 or p_carbs_max not between 0 and 900 then
      raise exception 'invalid_macro_goal:out_of_range:carbs' using errcode = '22023';
    end if;
  end if;

  -- Rige desde el «hoy» de la persona, aunque esté registrando el día que se cierra.
  select s.today into v_today from private.log_day_status_at(p_user, p_now, p_zone) s;

  insert into public.macro_goals (
    user_id, effective_from, protein_min_g, protein_max_g, fat_min_g, fat_max_g, carbs_min_g, carbs_max_g,
    method, inputs, client_request_id, created_at
  )
  values (
    p_user, v_today, p_protein_min, p_protein_max, p_fat_min, p_fat_max, p_carbs_min, p_carbs_max,
    p_method, v_inputs, p_request, p_now
  )
  on conflict on constraint macro_goals_request_key do nothing
  returning * into v_row;

  if not found then
    select * into v_row from public.macro_goals g where g.user_id = p_user and g.client_request_id = p_request;
  end if;

  return query select v_row.effective_from, v_row.protein_min_g is null;
end
$$;

revoke all on function private.set_macro_goal_at(uuid, integer, integer, integer, integer, integer, integer, text, jsonb, uuid, timestamptz, text)
  from public, anon, authenticated;

-- Devuelve { effective_from, removed }. Todos los valores nulos quitan el objetivo de macros.
create function public.set_macro_goal(
  protein_min_g integer,
  protein_max_g integer,
  fat_min_g integer,
  fat_max_g integer,
  carbs_min_g integer,
  carbs_max_g integer,
  method text,
  inputs jsonb,
  request_id uuid,
  client_timezone text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_result record;
begin
  if v_user is null or not private.is_session_fresh() then
    raise exception 'session_expired: la sesion vencio' using errcode = '42501';
  end if;

  select * into v_result
  from private.set_macro_goal_at(
    v_user, protein_min_g, protein_max_g, fat_min_g, fat_max_g, carbs_min_g, carbs_max_g, method, inputs,
    request_id, now(), private.effective_timezone(v_user, client_timezone)
  );

  return jsonb_build_object('effective_from', v_result.effective_from, 'removed', v_result.removed);
end
$$;

revoke all on function public.set_macro_goal(integer, integer, integer, integer, integer, integer, text, jsonb, uuid, text)
  from public, anon;
grant execute on function public.set_macro_goal(integer, integer, integer, integer, integer, integer, text, jsonb, uuid, text)
  to authenticated;
