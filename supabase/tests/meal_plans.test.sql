-- Spec 028: plan de comidas — privilegios, cálculo desde el catálogo, reemplazo, idempotencia, instantánea y aislamiento.
begin;
select plan(11);

select tests.create_user('a@test.local') as uid_a \gset
select tests.create_user('b@test.local') as uid_b \gset
select tests.create_food(:'uid_a', 'Arroz e2e', null, 130, '100g', 2.7, 28, 0.3) as f1 \gset
select tests.create_food(:'uid_b', 'Ajeno e2e', null, 100, '100g', 1, 1, 1) as fb \gset

select ok(
  not has_table_privilege('authenticated', 'public.meal_plans', 'insert')
    and not has_table_privilege('authenticated', 'public.meal_plan_items', 'update')
    and not has_function_privilege('anon', 'public.save_meal_plan(date, text, jsonb, jsonb, uuid)', 'execute'),
  'el cliente solo lee'
);

select tests.authenticate_as(:'uid_a');
create temp table vars (k text primary key, v text);
grant all on vars to public;
insert into vars values ('f1', :'f1'), ('fb', :'fb');
create function pg_temp.save(p_food text, p_qty numeric, p_request text) returns uuid language sql as $$
  select public.save_meal_plan(date '2026-12-10', 'training',
    jsonb_build_array(jsonb_build_object('label', 'Almuerzo', 'items',
      jsonb_build_array(jsonb_build_object('food_id', (select v from pg_temp.vars where k = p_food), 'quantity', p_qty)))),
    null, p_request::uuid)
$$;

select pg_temp.save('f1', 200, '90000000-0000-0000-0000-000000000001') as p1 \gset
select is(
  (select food_name || '|' || energy_kcal || '|' || protein_g || '|' || carbs_g from public.meal_plan_items),
  'Arroz e2e|260.00|5.40|56.00', 'FR-003: la base calcula los valores desde el catálogo'
);
select is(pg_temp.save('f1', 500, '90000000-0000-0000-0000-000000000001'), :'p1'::uuid, 'repetir la solicitud no cambia nada');
select pg_temp.save('f1', 100, '90000000-0000-0000-0000-000000000002');
select is((select count(*)::text || '|' || max(quantity)::text from public.meal_plan_items), '1|100.00', 'confirmar de nuevo reemplaza el plan del día');
select throws_ok($$ select pg_temp.save('f1', 0, '90000000-0000-0000-0000-000000000003') $$, '22023', 'invalid_meal_plan:quantity:quantity', 'la cantidad va de 1 a 5000');
select is((select count(*) from public.meal_plan_items), 1::bigint, 'un rechazo no borra el plan anterior');
select throws_ok($$ select pg_temp.save('fb', 100, '90000000-0000-0000-0000-000000000004') $$, '22023', 'invalid_meal_plan:not_found:food_id', 'no usa alimentos ajenos');
select is((select count(*) from public.meal_entries), 0::bigint, 'FR-007: planificar no escribe lo consumido');

select tests.clear_authentication();
delete from public.foods where id = :'f1';
select is((select food_name from public.meal_plan_items), 'Arroz e2e', 'FR-010: la instantánea se conserva al borrar el alimento');

select tests.authenticate_as(:'uid_b');
select is((select count(*) from public.meal_plans), 0::bigint, 'FR-011: otra cuenta no ve el plan');
select tests.clear_authentication();
select tests.authenticate_as(:'uid_a');
select public.delete_meal_plan(date '2026-12-10');
select is((select count(*) from public.meal_plan_items), 0::bigint, 'eliminar el plan quita sus ítems');

select * from finish();
rollback;
