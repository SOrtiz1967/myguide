-- Spec 026: la estimación confirmada se conserva (FR-006), solo en ítems estimados, con tope de tamaño y aislamiento.
begin;
select plan(9);

select tests.create_user('a@test.local') as uid_a \gset
select tests.create_user('b@test.local') as uid_b \gset

select tests.authenticate_as(:'uid_a');
select public.add_estimated_entries(
  jsonb_build_object(
    'log_date', to_char(now(), 'YYYY-MM-DD'), 'meal', 'lunch',
    'items', jsonb_build_array(
      jsonb_build_object('description', '  Milanesa ', 'quantity_text', '2 unidades', 'energy_kcal', 520, 'protein_g', 44, 'fat_g', 24),
      jsonb_build_object('description', 'Puré', 'energy_kcal', 180)
    )
  ),
  '91000000-0000-0000-0000-000000000001'
) as ids \gset

select is(
  (select original_estimate::text from public.meal_entries where energy_kcal = 520),
  '{"name": "Milanesa", "fat_g": 24, "protein_g": 44, "energy_kcal": 520, "quantity_text": "2 unidades"}',
  'FR-006: la estimación se guarda tal como se confirmó, solo con lo que tenía'
);
select is(
  (select original_estimate::text from public.meal_entries where energy_kcal = 180),
  '{"name": "Puré", "energy_kcal": 180}', 'un valor que la estimación no tenía no aparece (no es cero)'
);

-- repetir la confirmación no duplica ni cambia la estimación
select public.add_estimated_entries(
  jsonb_build_object(
    'log_date', to_char(now(), 'YYYY-MM-DD'), 'meal', 'lunch',
    'items', jsonb_build_array(
      jsonb_build_object('description', 'Otra cosa', 'energy_kcal', 1),
      jsonb_build_object('description', 'Puré', 'energy_kcal', 180)
    )
  ),
  '91000000-0000-0000-0000-000000000001'
);
select is((select count(*) from public.meal_entries), 2::bigint, 'idempotente: no duplica');
select is(
  (select original_estimate ->> 'name' from public.meal_entries where energy_kcal = 520), 'Milanesa',
  'idempotente: la estimación original no se pisa'
);

-- editar el ítem no toca la estimación original
select public.update_meal_entry((:'ids'::uuid[])[1], '{"energy_kcal": 260}'::jsonb);
select is(
  (select energy_kcal::int || '|' || (original_estimate ->> 'energy_kcal') from public.meal_entries where id = (:'ids'::uuid[])[1]),
  '260|520', 'editar el valor conserva la estimación original'
);

-- solo un ítem estimado puede tenerla
select tests.clear_authentication();
select throws_ok(
  $$ insert into public.meal_entries (user_id, log_date, meal, origin, status, food_name, energy_kcal, original_estimate)
     select user_id, log_date, meal, 'manual', 'confirmed', 'x', 1, '{"energy_kcal": 1}'::jsonb from public.meal_entries limit 1 $$,
  '23514', null, 'un ítem que no es estimado no puede tener estimación original'
);
select throws_ok(
  $$ update public.meal_entries set original_estimate = jsonb_build_object('x', repeat('a', 5000)) where energy_kcal = 260 $$,
  '23514', null, 'la estimación tiene un tope de 4 KB'
);
select throws_ok(
  $$ update public.meal_entries set original_estimate = '[1]'::jsonb where energy_kcal = 260 $$,
  '23514', null, 'la estimación es un objeto'
);

-- aislamiento
select tests.authenticate_as(:'uid_b');
select is((select count(*) from public.meal_entries where original_estimate is not null), 0::bigint, 'otra cuenta no ve la estimación');
select tests.clear_authentication();

select * from finish();
rollback;
