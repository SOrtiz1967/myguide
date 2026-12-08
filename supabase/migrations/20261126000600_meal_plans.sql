-- Spec 028: plan de comidas confirmado, un plan por persona y día. Lo planificado nunca toca lo consumido (`meal_entries`).
-- Cada ítem guarda una instantánea del nombre y los valores calculados por la base a partir del catálogo: si el alimento
-- cambia o se elimina, el plan confirmado se conserva. Confirmar de nuevo un día reemplaza su plan.

create table public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_date date not null,
  day_type text not null,
  target_snapshot jsonb,
  last_request_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint meal_plans_day_key unique (user_id, plan_date),
  constraint meal_plans_day_type_check check (day_type in ('rest', 'training', 'intense_training', 'high_activity', 'low_activity'))
);

create table public.meal_plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.meal_plans (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  meal_slot smallint not null,
  meal_label text not null,
  position smallint not null,
  food_id uuid references public.foods (id) on delete set null,
  food_name text not null,
  reference_basis text not null,
  quantity numeric(8, 2) not null,
  energy_kcal numeric(10, 2) not null,
  protein_g numeric(10, 2) not null,
  carbs_g numeric(10, 2) not null,
  fat_g numeric(10, 2) not null,
  constraint meal_plan_items_key unique (plan_id, meal_slot, position),
  constraint meal_plan_items_slot_check check (meal_slot between 1 and 8 and position between 1 and 12),
  constraint meal_plan_items_label_check check (char_length(meal_label) between 1 and 40),
  constraint meal_plan_items_quantity_check check (quantity between 1 and 5000)
);

create index meal_plan_items_user on public.meal_plan_items (user_id);

alter table public.meal_plans enable row level security;
alter table public.meal_plan_items enable row level security;
revoke all on public.meal_plans, public.meal_plan_items from anon, authenticated;
grant all on public.meal_plans, public.meal_plan_items to service_role;
grant select on public.meal_plans, public.meal_plan_items to authenticated;

create policy meal_plans_select_own on public.meal_plans
  for select to authenticated using (user_id = (select auth.uid()) and (select private.is_session_fresh()));
create policy meal_plan_items_select_own on public.meal_plan_items
  for select to authenticated using (user_id = (select auth.uid()) and (select private.is_session_fresh()));

-- meals: [{"label": "Desayuno", "items": [{"food_id": "...", "quantity": 150}]}]
create function public.save_meal_plan(plan_date date, day_type text, meals jsonb, target jsonb, request_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_user uuid := auth.uid();
  v_plan uuid;
  v_last uuid;
  v_meal jsonb;
  v_item jsonb;
  v_label text;
  v_slot integer := 0;
  v_pos integer;
  v_qty numeric;
  v_food public.foods%rowtype;
begin
  if v_user is null or not private.is_session_fresh() then
    raise exception 'session_expired: la sesion vencio' using errcode = '42501';
  end if;
  if request_id is null then
    raise exception 'invalid_meal_plan:request_required:request_id' using errcode = '22023';
  end if;
  if plan_date is null then
    raise exception 'invalid_meal_plan:required:plan_date' using errcode = '22023';
  end if;
  if day_type is null or day_type not in ('rest', 'training', 'intense_training', 'high_activity', 'low_activity') then
    raise exception 'invalid_meal_plan:invalid:day_type' using errcode = '22023';
  end if;

  select p.id, p.last_request_id into v_plan, v_last from public.meal_plans p
  where p.user_id = v_user and p.plan_date = save_meal_plan.plan_date;
  if v_last = request_id then
    return v_plan;
  end if;

  if meals is null or jsonb_typeof(meals) <> 'array' or jsonb_array_length(meals) not between 1 and 8 then
    raise exception 'invalid_meal_plan:meal_count:meals' using errcode = '22023';
  end if;

  delete from public.meal_plans p where p.user_id = v_user and p.plan_date = save_meal_plan.plan_date;
  insert into public.meal_plans (user_id, plan_date, day_type, target_snapshot, last_request_id)
  values (v_user, plan_date, day_type, target, request_id)
  returning id into v_plan;

  for v_meal in select * from jsonb_array_elements(meals) loop
    v_slot := v_slot + 1;
    v_label := btrim(coalesce(v_meal ->> 'label', ''));
    if char_length(v_label) not between 1 and 40 then
      raise exception 'invalid_meal_plan:label:meals' using errcode = '22023';
    end if;
    if jsonb_typeof(v_meal -> 'items') is distinct from 'array' or jsonb_array_length(v_meal -> 'items') not between 1 and 12 then
      raise exception 'invalid_meal_plan:item_count:items' using errcode = '22023';
    end if;
    v_pos := 0;
    for v_item in select * from jsonb_array_elements(v_meal -> 'items') loop
      v_pos := v_pos + 1;
      if jsonb_typeof(v_item -> 'quantity') is distinct from 'number' then
        raise exception 'invalid_meal_plan:quantity:quantity' using errcode = '22023';
      end if;
      v_qty := (v_item ->> 'quantity')::numeric;
      if v_qty < 1 or v_qty > 5000 then
        raise exception 'invalid_meal_plan:quantity:quantity' using errcode = '22023';
      end if;
      select * into v_food from public.foods f
      where f.id = (v_item ->> 'food_id')::uuid and (f.user_id is null or f.user_id = v_user);
      if not found or v_food.energy_kcal is null then
        raise exception 'invalid_meal_plan:not_found:food_id' using errcode = '22023';
      end if;
      insert into public.meal_plan_items (
        plan_id, user_id, meal_slot, meal_label, position, food_id, food_name, reference_basis, quantity,
        energy_kcal, protein_g, carbs_g, fat_g
      ) values (
        v_plan, v_user, v_slot, v_label, v_pos, v_food.id, v_food.name, v_food.reference_basis, v_qty,
        round(v_food.energy_kcal * v_qty / 100, 2), round(coalesce(v_food.protein_g, 0) * v_qty / 100, 2),
        round(coalesce(v_food.carbs_g, 0) * v_qty / 100, 2), round(coalesce(v_food.fat_g, 0) * v_qty / 100, 2)
      );
    end loop;
  end loop;
  return v_plan;
end
$$;

create function public.delete_meal_plan(plan_date date)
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
  delete from public.meal_plans p where p.user_id = v_user and p.plan_date = delete_meal_plan.plan_date;
end
$$;

revoke all on function public.save_meal_plan(date, text, jsonb, jsonb, uuid) from public, anon;
revoke all on function public.delete_meal_plan(date) from public, anon;
grant execute on function public.save_meal_plan(date, text, jsonb, jsonb, uuid) to authenticated;
grant execute on function public.delete_meal_plan(date) to authenticated;
