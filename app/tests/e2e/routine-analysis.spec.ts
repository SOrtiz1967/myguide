// Spec 036: análisis de una rutina y de la semana — series por grupo, duración, observación ocultable y a11y.
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { es } from '../../src/copy/es'
import { clearSeededExercises, seedOwnExercise } from './exercises-support'
import { dbQuery, register, resetRateLimits, stubTurnstile, uniqueEmail } from './support'

const t = es.analysis
const userOf = (email: string) => `(select id from auth.users where email = '${email}')`

test.beforeAll(() => clearSeededExercises())
test.afterAll(() => clearSeededExercises())
test.beforeEach(async ({ page }) => {
  test.setTimeout(150_000)
  resetRateLimits()
  await stubTurnstile(page)
})

test('analiza la rutina y la semana, y deja ocultar una observación', async ({ page }) => {
  const email = uniqueEmail('analisis')
  await register(page, email)
  const press = seedOwnExercise(email, { name: 'Press e2e', primary: ['chest'] })
  const routine = dbQuery(
    `select tests.create_routine(${userOf(email)}, 'Empuje e2e', array['${press}'::uuid], 4)`,
  )
  for (const weekday of [1, 2]) {
    dbQuery(
      `insert into public.weekly_plan_days (user_id, weekday, routine_id, routine_name) values (${userOf(email)}, ${weekday}, '${routine}', 'Empuje e2e')`,
    )
  }

  await page.goto(`/entrenamiento/rutinas/${routine}`)
  const card = page.getByRole('region', { name: t.title })
  await expect(card.getByText(/Duración estimada: entre \d+ y \d+ minutos/)).toBeVisible()
  await expect(card.getByText(/Pecho: 4 series ponderadas/)).toBeVisible()
  await expect(card.getByText(t.none)).toBeVisible()

  await page.goto('/entrenamiento/rutinas')
  const week = page.getByRole('region', { name: t.weekTitle })
  await expect(week.getByText(/Pecho: 8 series ponderadas.*2 días/)).toBeVisible()
  const observation = week.getByText(/Pecho aparece en días seguidos/)
  await expect(observation).toBeVisible()
  await page.setViewportSize({ width: 375, height: 800 })
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(
    results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
  ).toEqual([])
  await week.getByRole('button', { name: /^Ocultar: Pecho aparece/ }).click()
  await expect(observation).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('region', { name: t.weekTitle })).toBeVisible()
  await expect(page.getByText(/Pecho aparece en días seguidos/)).toHaveCount(0)
})
