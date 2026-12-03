// Spec 030: sugerencia de progresión por ejercicio — verla, entender el porqué, editar el criterio, ignorarla,
// aislamiento y accesibilidad a 375 y 1280 px.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { es } from '../../src/copy/es'
import { clearSeededExercises, seedOwnExercise } from './exercises-support'
import { dbQuery, register, resetRateLimits, stubTurnstile, uniqueEmail } from './support'

const t = es.training.progression

const userOf = (email: string) => `(select id from auth.users where email = '${email}')`
const exerciseId = (email: string) =>
  dbQuery(`select id from public.exercises where user_id = ${userOf(email)} and name = 'Press e2e'`)

/** Dos sesiones realizadas, una semana aparte, con 3 series de 12 repeticiones a 60 kg. */
function seedTwoSessions(email: string) {
  const ex = exerciseId(email)
  for (const daysAgo of [3, 10]) {
    dbQuery(
      `select tests.add_session_set(tests.add_session_exercise(tests.create_session(${userOf(email)}, current_date - ${daysAgo}, 'completed'), '${ex}'), 12, 60)`,
    )
  }
  // Las dos series restantes de cada sesión.
  dbQuery(
    `select tests.add_session_set(x.id, 12, 60) from public.session_exercises x, generate_series(1, 2) where x.user_id = ${userOf(email)}`,
  )
}

async function expectNoViolations(page: Page, name: string) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  const serious = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  )
  expect(
    serious.map((v) => `${v.id}: ${v.help} ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
    name,
  ).toEqual([])
}

test.beforeAll(() => {
  clearSeededExercises()
})
test.afterAll(() => {
  clearSeededExercises()
})
test.beforeEach(async ({ page }) => {
  test.setTimeout(150_000)
  resetRateLimits()
  await stubTurnstile(page)
})

test('ver la sugerencia, entender el porqué, cambiar el criterio e ignorarla', async ({ page }) => {
  const email = uniqueEmail('prog')
  await register(page, email)
  seedOwnExercise(email, { name: 'Press e2e', measurement: 'reps_weight' })
  const id = exerciseId(email)

  // Sin historial no hay sugerencia inventada.
  await page.goto(`/ejercicios/${id}/historia`)
  await expect(page.getByText(t.insufficient)).toBeVisible()

  seedTwoSessions(email)
  await page.reload()
  await expect(page.getByText(t.raise('62,5', 8))).toBeVisible()
  expect(
    dbQuery(
      `select count(*) from public.exercise_progression_settings where user_id = ${userOf(email)}`,
    ),
  ).toBe('0')

  // El porqué: la regla y las sesiones usadas.
  await page.getByRole('button', { name: t.why }).click()
  await expect(page.getByText(t.rule.raise!)).toBeVisible()
  await expect(page.getByText(t.criterion)).toBeVisible()

  // Cambiar el criterio: incremento de 5 kg. Solo se confirma tras la respuesta del servidor.
  await page.getByRole('button', { name: t.changeCriterion }).click()
  await page.getByLabel(t.settings.increment).fill('5')
  await page.getByRole('button', { name: t.settings.save }).click()
  await expect(page.getByText(t.raise('65', 8))).toBeVisible()
  expect(
    dbQuery(
      `select increment_kg::text || '|' || rep_min || '|' || rep_max from public.exercise_progression_settings where user_id = ${userOf(email)}`,
    ),
  ).toBe('5.00|8|12')

  // Ignorar la sugerencia no guarda nada ni cambia el plan.
  await page.getByRole('button', { name: t.ignore }).click()
  await expect(page.getByRole('region', { name: t.title })).toHaveCount(0)
  expect(
    dbQuery(`select count(*) from public.workout_sessions where user_id = ${userOf(email)}`),
  ).toBe('2')
})

test('otra cuenta no ve el criterio de A', async ({ page }) => {
  const a = uniqueEmail('prog-a')
  await register(page, a)
  seedOwnExercise(a, { name: 'Press e2e', measurement: 'reps_weight' })
  seedTwoSessions(a)
  await page.goto(`/ejercicios/${exerciseId(a)}/historia`)
  await page.getByRole('button', { name: t.changeCriterion }).click()
  await page.getByLabel(t.settings.increment).fill('1,25')
  await page.getByRole('button', { name: t.settings.save }).click()
  await expect(page.getByText(t.raise('61,25', 8))).toBeVisible()

  await page.context().clearCookies()
  await page.evaluate(() => window.localStorage.clear())
  const b = uniqueEmail('prog-b')
  await register(page, b)
  expect(
    dbQuery(
      `select count(*) from public.exercise_progression_settings where user_id = ${userOf(b)}`,
    ),
  ).toBe('0')
})

for (const viewport of [
  { width: 375, height: 800 },
  { width: 1280, height: 900 },
]) {
  test(`accesibilidad y sin desplazamiento horizontal a ${viewport.width} px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    const email = uniqueEmail('prog-a11y')
    await register(page, email)
    seedOwnExercise(email, { name: 'Press e2e', measurement: 'reps_weight' })
    seedTwoSessions(email)
    await page.goto(`/ejercicios/${exerciseId(email)}/historia`)
    await page.getByRole('button', { name: t.why }).click()
    await page.getByRole('button', { name: t.changeCriterion }).click()
    await expect(page.getByLabel(t.settings.increment)).toBeVisible()
    await expectNoViolations(page, `sugerencia ${viewport.width}`)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })
}
