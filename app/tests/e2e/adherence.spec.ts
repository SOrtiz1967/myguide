// Spec 035: adherencia — pocos datos, porcentaje con semanas cerradas, cancelada fuera del total, aislamiento y a11y.
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { es } from '../../src/copy/es'
import { dbQuery, register, resetRateLimits, stubTurnstile, uniqueEmail } from './support'

const t = es.adherence
const userOf = (email: string) => `(select id from auth.users where email = '${email}')`
const monday = (weeksAgo: number) =>
  `(date_trunc('week', current_date::timestamp)::date - ${7 * weeksAgo})`

/** Plan lunes y jueves desde hace 4 semanas: 4 semanas cerradas, con 6 de 7 hechas y una cancelada. */
function seed(email: string) {
  const user = userOf(email)
  dbQuery(
    `insert into public.weekly_plan_versions (user_id, effective_from, days) values (${user}, ${monday(4)}, jsonb_build_object('1', jsonb_build_object('routine_name', 'A', 'planned_sets', 3), '4', jsonb_build_object('routine_name', 'B', 'planned_sets', 3)))`,
  )
  const session = (date: string, status: string) => {
    const id = dbQuery(`select tests.create_session(${user}, ${date}, '${status}')`)
    dbQuery(`update public.workout_sessions set has_plan = true where id = '${id}'`)
  }
  for (const weeksAgo of [4, 3, 2]) {
    session(monday(weeksAgo), 'completed')
    session(`${monday(weeksAgo)} + 3`, 'completed')
  }
  session(monday(1), 'completed')
  session(`${monday(1)} + 3`, 'cancelled')
}

test.beforeEach(async ({ page }) => {
  test.setTimeout(150_000)
  resetRateLimits()
  await stubTurnstile(page)
})

test('sin datos lo dice; con 4 semanas muestra el porcentaje y saca la cancelada del total', async ({
  page,
}) => {
  const email = uniqueEmail('adh')
  await register(page, email)
  await page.goto('/entrenamiento/adherencia')
  await expect(page.getByText(t.fewData)).toBeVisible()

  seed(email)
  await page.reload()
  await expect(page.getByText(t.percent('100 %', 7, 7, 4))).toBeVisible()
  await expect(page.getByText(t.cancelled(1))).toBeVisible()
  await expect(page.getByText(t.met(4, 4))).toBeVisible()
  await expect(page.getByText(t.rules)).toBeVisible()
})

test('otra cuenta no ve la adherencia de A y la pantalla es accesible', async ({ page }) => {
  const a = uniqueEmail('adh-a')
  await register(page, a)
  seed(a)
  await page.context().clearCookies()
  await page.evaluate(() => window.localStorage.clear())
  await register(page, uniqueEmail('adh-b'))
  await page.goto('/entrenamiento/adherencia')
  await expect(page.getByText(t.fewData)).toBeVisible()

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
})
