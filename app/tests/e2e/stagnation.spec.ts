// Spec 033: progreso reciente — ver un posible estancamiento, descartarlo, marcar una descarga, pocos datos,
// aislamiento y accesibilidad a 375 y 1280 px.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { es } from '../../src/copy/es'
import { clearSeededExercises, seedOwnExercise } from './exercises-support'
import { dbQuery, register, resetRateLimits, stubTurnstile, uniqueEmail } from './support'

const t = es.stagnation

const userOf = (email: string) => `(select id from auth.users where email = '${email}')`

/** Tres sesiones anteriores y cinco semanales (la última hoy), todas de 3 series de 25 kg × 10: sin mejora clara. */
function seedFlat(email: string, name = 'Press e2e') {
  const ex = seedOwnExercise(email, { name, measurement: 'reps_weight' })
  for (const daysAgo of [60, 53, 46, 28, 21, 14, 7, 0]) {
    dbQuery(
      `select tests.add_session_set(x, 10, 25) from (select tests.add_session_exercise(tests.create_session(${userOf(email)}, current_date - ${daysAgo}, 'completed'), '${ex}') as x) q, generate_series(1, 3)`,
    )
  }
  return ex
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

test('ver el posible estancamiento, entender el criterio y descartarlo', async ({ page }) => {
  const email = uniqueEmail('stag')
  await register(page, email)
  const ex = seedFlat(email)

  await page.goto('/entrenamiento/estancamiento')
  const list = page.getByRole('list', { name: t.title })
  await expect(list.getByText('Press e2e')).toBeVisible()
  await expect(list.getByText(t.status.stagnant)).toBeVisible()
  await expect(list.getByText(/5 sesiones entre el/)).toBeVisible()
  await expect(list.getByText(t.clear)).toBeVisible()
  // La tarjeta del ejercicio dice lo mismo.
  await page.goto(`/ejercicios/${ex}/evolucion`)
  await expect(page.getByRole('region', { name: t.card.title })).toContainText(t.status.stagnant)

  // Descartar lo oculta y se conserva al recargar.
  await page.goto('/entrenamiento/estancamiento')
  await page.getByRole('button', { name: t.dismiss }).click()
  await expect(page.getByText(t.none)).toBeVisible()
  expect(
    dbQuery(
      `select session_count from public.stagnation_dismissals where user_id = ${userOf(email)}`,
    ),
  ).toBe('8')
  await page.reload()
  await expect(page.getByText(t.none)).toBeVisible()
})

test('marcar una descarga deja fuera esas sesiones y se puede quitar', async ({ page }) => {
  const email = uniqueEmail('stag-deload')
  await register(page, email)
  seedFlat(email)
  await page.goto('/entrenamiento/estancamiento')
  await expect(page.getByText(t.status.stagnant)).toBeVisible()

  await page.getByLabel(t.periods.start).fill(dbQuery(`select current_date - 30`))
  await page.getByLabel(t.periods.end).fill(dbQuery(`select current_date - 6`))
  await page.getByLabel(t.periods.note).fill('Vacaciones')
  await page.getByRole('button', { name: t.periods.add }).click()
  await expect(page.getByText(t.periods.saved)).toBeVisible()
  expect(
    dbQuery(`select count(*) from public.training_periods where user_id = ${userOf(email)}`),
  ).toBe('1')
  await expect(page.getByText(t.none)).toBeVisible()

  await page.getByRole('button', { name: new RegExp(`^Quitar ${t.periods.kinds.deload}`) }).click()
  await expect(page.getByText(t.periods.removed)).toBeVisible()
  await expect(page.getByText(t.status.stagnant)).toBeVisible()
})

test('con pocas sesiones no se marca y se explica', async ({ page }) => {
  const email = uniqueEmail('stag-few')
  await register(page, email)
  const ex = seedOwnExercise(email, { name: 'Remo e2e', measurement: 'reps_weight' })
  dbQuery(
    `select tests.add_session_set(tests.add_session_exercise(tests.create_session(${userOf(email)}, current_date - 3, 'completed'), '${ex}'), 10, 40)`,
  )
  await page.goto(`/ejercicios/${ex}/evolucion`)
  const card = page.getByRole('region', { name: t.card.title })
  await expect(card).toContainText(t.status.insufficient)
  await expect(card).toContainText(t.reasons.few_sessions)
  await expect(card).not.toContainText(t.status.stagnant)
})

test('otra cuenta no ve el progreso de A', async ({ page }) => {
  const a = uniqueEmail('stag-a')
  await register(page, a)
  seedFlat(a)
  await page.context().clearCookies()
  await page.evaluate(() => window.localStorage.clear())
  await register(page, uniqueEmail('stag-b'))
  await page.goto('/entrenamiento/estancamiento')
  await expect(page.getByText(t.none)).toBeVisible()
  await expect(page.getByText('Press e2e')).toHaveCount(0)
})

for (const viewport of [
  { width: 375, height: 800 },
  { width: 1280, height: 900 },
]) {
  test(`accesibilidad y sin desplazamiento horizontal a ${viewport.width} px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    const email = uniqueEmail('stag-a11y')
    await register(page, email)
    const ex = seedFlat(email)
    for (const path of ['/entrenamiento/estancamiento', `/ejercicios/${ex}/evolucion`]) {
      await page.goto(path)
      await expect(page.getByText(t.status.stagnant).first()).toBeVisible()
      await expectNoViolations(page, `${path} ${viewport.width}`)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(0)
    }
  })
}
