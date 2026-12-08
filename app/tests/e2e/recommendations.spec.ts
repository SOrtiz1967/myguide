// Spec 037: recomendaciones — sin datos, con proteína baja, ocultar el área e ignorar; a11y a 375 px.
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { es } from '../../src/copy/es'
import { dbQuery, register, resetRateLimits, stubTurnstile, uniqueEmail } from './support'

const t = es.recommendations
const userOf = (email: string) => `(select id from auth.users where email = '${email}')`

test.beforeEach(async ({ page }) => {
  test.setTimeout(150_000)
  resetRateLimits()
  await stubTurnstile(page)
})

test('sin datos no hay recomendaciones; con proteína baja aparece y se puede ocultar o ignorar', async ({
  page,
}) => {
  const email = uniqueEmail('reco')
  await register(page, email)
  await page.goto('/recomendaciones')
  await expect(page.getByText(t.none)).toBeVisible()

  dbQuery(
    `insert into public.macro_goals (user_id, effective_from, protein_min_g, protein_max_g, carbs_min_g, carbs_max_g, fat_min_g, fat_max_g, method, client_request_id) values (${userOf(email)}, current_date - 20, 150, 170, 200, 250, 50, 70, 'manual', gen_random_uuid())`,
  )
  dbQuery(
    `select tests.create_manual_entry(${userOf(email)}, current_date - g, 'lunch', 'Comida e2e', 500) from generate_series(1, 8) g`,
  )
  dbQuery(`update public.meal_entries set protein_g = 40 where user_id = ${userOf(email)}`)
  await page.reload()
  const list = page.getByRole('list', { name: t.title })
  await expect(list.getByRole('heading', { name: t.protein.headline })).toBeVisible()
  await expect(list.getByText(/Promedio de 40 g en 8 días/)).toBeVisible()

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

  await page.getByRole('button', { name: t.areas.nutrition, exact: true }).click()
  await expect(page.getByText(t.hiddenAreas(t.areas.nutrition))).toBeVisible()
  await expect(page.getByRole('heading', { name: t.protein.headline })).toHaveCount(0)
  await page.getByRole('button', { name: t.areas.nutrition, exact: true }).click()
  await page.getByRole('button', { name: t.ignoreLabel(t.protein.headline) }).click()
  await page.reload()
  await expect(page.getByText(t.none)).toBeVisible()
})
