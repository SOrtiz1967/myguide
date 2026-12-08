// Spec 028: plan de comidas — sin objetivo, generar, editar, confirmar, lista de compras, no tocar lo consumido y a11y.
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { es } from '../../src/copy/es'
import { dbQuery, register, resetRateLimits, stubTurnstile, uniqueEmail } from './support'

const t = es.mealPlan
const userOf = (email: string) => `(select id from auth.users where email = '${email}')`

function seedFoods(email: string) {
  for (const [name, kcal, p, c, f] of [
    ['Pollo plan', 165, 31, 0, 3.6],
    ['Arroz plan', 130, 2.7, 28, 0.3],
    ['Aceite plan', 884, 0, 0, 100],
  ] as const) {
    dbQuery(
      `select tests.create_food(${userOf(email)}, '${name}', null, ${kcal}, '100g', ${p}, ${c}, ${f})`,
    )
  }
}

test.beforeEach(async ({ page }) => {
  test.setTimeout(150_000)
  resetRateLimits()
  await stubTurnstile(page)
})

test('pide objetivo; con objetivo arma, confirma y suma la lista de compras', async ({ page }) => {
  const email = uniqueEmail('plan')
  await register(page, email)
  seedFoods(email)
  await page.goto('/plan-comidas')
  await expect(page.getByText(t.needGoal)).toBeVisible()

  dbQuery(
    `insert into public.energy_goals (user_id, effective_from, kcal, client_request_id) values (${userOf(email)}, current_date - 1, 2200, gen_random_uuid())`,
  )
  dbQuery(
    `insert into public.macro_goals (user_id, effective_from, protein_min_g, protein_max_g, carbs_min_g, carbs_max_g, fat_min_g, fat_max_g, method, client_request_id) values (${userOf(email)}, current_date - 1, 150, 170, 230, 270, 55, 70, 'formula_015', gen_random_uuid())`,
  )
  await page.reload()
  await page.getByRole('button', { name: t.generate }).click()
  await expect(page.getByText(t.within)).toBeVisible()
  expect(dbQuery(`select count(*) from public.meal_plans where user_id = ${userOf(email)}`)).toBe(
    '0',
  )

  await page.getByRole('button', { name: t.confirm }).click()
  await expect(page.getByText(t.saved)).toBeVisible()
  expect(dbQuery(`select count(*) from public.meal_plans where user_id = ${userOf(email)}`)).toBe(
    '1',
  )
  expect(dbQuery(`select count(*) from public.meal_entries where user_id = ${userOf(email)}`)).toBe(
    '0',
  )
  await expect(
    page.getByRole('list', { name: t.shopping.title }).getByText(/Pollo plan/),
  ).toBeVisible()

  await page.setViewportSize({ width: 375, height: 800 })
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(
    results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
  ).toEqual([])
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)

  await page.getByRole('button', { name: t.delete }).click()
  await expect(page.getByText(t.deleted)).toBeVisible()
})
