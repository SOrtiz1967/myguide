// Spec 038: progreso integral — cuenta vacía, con datos, cambiar período, ocultar peso, aislamiento y a11y.
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { es } from '../../src/copy/es'
import { dbQuery, register, resetRateLimits, stubTurnstile, uniqueEmail } from './support'

const t = es.progressDashboard
const userOf = (email: string) => `(select id from auth.users where email = '${email}')`

test.beforeEach(async ({ page }) => {
  test.setTimeout(150_000)
  resetRateLimits()
  await stubTurnstile(page)
})

test('sin datos lo dice; con datos muestra los bloques, conserva el período y deja ocultar el peso', async ({
  page,
}) => {
  const email = uniqueEmail('dash')
  await register(page, email)
  await page.goto('/progreso')
  await expect(page.getByText(t.insufficient)).toBeVisible()
  await expect(page.getByRole('region', { name: t.body.title }).getByText(t.noData)).toBeVisible()

  for (const g of [2, 5, 9]) {
    dbQuery(`select tests.create_session(${userOf(email)}, current_date - ${g}, 'completed')`)
  }
  dbQuery(
    `insert into public.body_measurements (user_id, kind, value, measured_on, client_request_id) select ${userOf(email)}, 'weight', 80, current_date - g, gen_random_uuid() from unnest(array[1, 2, 24, 27]) g`,
  )
  await page.reload()
  const training = page.getByRole('region', { name: t.training.title })
  await expect(training.getByText('3', { exact: true }).first()).toBeVisible()
  await expect(page.getByText(/mientras tu peso promedio se mantuvo estable/)).toBeVisible()

  await page.getByRole('button', { name: t.period(7) }).click()
  await expect(page).toHaveURL(/periodo=7/)
  await expect(training.getByText('2', { exact: true }).first()).toBeVisible()
  await page.getByLabel(t.hideWeight).uncheck()
  await expect(page.getByText(t.body.weight)).toHaveCount(0)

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

  await page.context().clearCookies()
  await page.evaluate(() => window.localStorage.clear())
  await register(page, uniqueEmail('dash-b'))
  await page.goto('/progreso')
  await expect(page.getByText(t.insufficient)).toBeVisible()
})
