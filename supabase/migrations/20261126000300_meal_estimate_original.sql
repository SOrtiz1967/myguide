-- Spec 026: la estimación de la IA se conserva tal como se confirmó.
-- Con ella, cambiar la cantidad de un ítem estimado recalcula de forma proporcional y determinista, sin llamar a la IA
-- (FR-006 y FR-007), y se puede volver a la estimación original. Solo los ítems de origen «estimado» la tienen; los
-- confirmados antes de esta migración quedan en nulo: no se reconstruye lo que no se guardó.

alter table public.meal_entries
  add column original_estimate jsonb,
  add constraint meal_entries_original_estimate_origin_check
    check (original_estimate is null or origin = 'estimated'),
  add constraint meal_entries_original_estimate_shape_check
    check (original_estimate is null or (jsonb_typeof(original_estimate) = 'object' and octet_length(original_estimate::text) <= 4096));

create or replace function public.add_estimated_entries(entries jsonb, request_id uuid)
returns uuid[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_meal text;
  v_date date;
  v_items jsonb;
  v_count int;
  v_item jsonb;
  v_index int := 0;
  v_description text;
  v_item_request uuid;
  v_id uuid;
  v_ids uuid[] := array[]::uuid[];
begin
  if v_user is null or not private.is_session_fresh() then
    raise exception 'session_expired: la sesion vencio' using errcode = '42501';
  end if;
  if request_id is null then
    raise exception 'invalid_entry:invalid_request:request_id' using errcode = '22023';
  end if;

  v_meal := entries ->> 'meal';
  if v_meal is null or v_meal not in ('breakfast', 'lunch', 'snack', 'dinner', 'extra') then
    raise exception 'invalid_entry:invalid_meal:meal' using errcode = '22023';
  end if;
  v_date := private.parse_log_date(v_user, entries ->> 'log_date');

  v_items := entries -> 'items';
  if jsonb_typeof(v_items) is distinct from 'array' then
    raise exception 'invalid_entry:invalid_items:items' using errcode = '22023';
  end if;
  v_count := jsonb_array_length(v_items);
  if v_count < 1 or v_count > 12 then
    raise exception 'invalid_entry:invalid_items:items' using errcode = '22023';
  end if;

  for v_item in select value from jsonb_array_elements(v_items) loop
    if jsonb_typeof(v_item) is distinct from 'object' then
      raise exception 'invalid_entry:invalid_items:items' using errcode = '22023';
    end if;
    v_description := btrim(coalesce(v_item ->> 'description', ''));
    if v_description = '' then
      raise exception 'invalid_entry:description_required:description' using errcode = '22023';
    end if;
    if char_length(v_description) > 200 then
      raise exception 'invalid_entry:out_of_range:description' using errcode = '22023';
    end if;
    perform private.validate_manual_values(v_item);

    -- Identificador estable por ítem: mismo request_id y misma posición, mismo identificador.
    v_item_request := md5(request_id::text || ':' || v_index::text)::uuid;
    v_index := v_index + 1;

    select e.id into v_id from public.meal_entries e
    where e.user_id = v_user and e.client_request_id = v_item_request;
    if not found then
      begin
        insert into public.meal_entries (
          user_id, log_date, meal, origin, status, food_name, quantity_text,
          energy_kcal, protein_g, carbs_g, sugars_g, fat_g, saturated_fat_g, fiber_g, sodium_mg,
          original_estimate, client_request_id
        ) values (
          v_user, v_date, v_meal, 'estimated', 'confirmed', v_description,
          nullif(btrim(coalesce(v_item ->> 'quantity_text', '')), ''),
          (v_item ->> 'energy_kcal')::numeric, (v_item ->> 'protein_g')::numeric,
          (v_item ->> 'carbs_g')::numeric, (v_item ->> 'sugars_g')::numeric,
          (v_item ->> 'fat_g')::numeric, (v_item ->> 'saturated_fat_g')::numeric,
          (v_item ->> 'fiber_g')::numeric, (v_item ->> 'sodium_mg')::numeric,
          -- La estimación tal como se confirmó: base para recalcular al cambiar la cantidad, sin volver a la IA.
          jsonb_strip_nulls(jsonb_build_object(
            'name', v_description,
            'quantity_text', nullif(btrim(coalesce(v_item ->> 'quantity_text', '')), ''),
            'energy_kcal', (v_item ->> 'energy_kcal')::numeric, 'protein_g', (v_item ->> 'protein_g')::numeric,
            'carbs_g', (v_item ->> 'carbs_g')::numeric, 'sugars_g', (v_item ->> 'sugars_g')::numeric,
            'fat_g', (v_item ->> 'fat_g')::numeric, 'saturated_fat_g', (v_item ->> 'saturated_fat_g')::numeric,
            'fiber_g', (v_item ->> 'fiber_g')::numeric, 'sodium_mg', (v_item ->> 'sodium_mg')::numeric
          )),
          v_item_request
        ) returning id into v_id;
      exception when unique_violation then
        -- Otra llamada con el mismo identificador ganó la carrera: devuelve la suya.
        select e.id into v_id from public.meal_entries e
        where e.user_id = v_user and e.client_request_id = v_item_request;
        if not found then
          raise;
        end if;
      end;
    end if;
    v_ids := v_ids || v_id;
  end loop;

  return v_ids;
end
$$;
