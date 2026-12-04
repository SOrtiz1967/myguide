// Spec 031: volumen por grupo muscular — vacío, conteo directo e indirecto, semana en curso, comparación,
// aislamiento y accesibilidad a 375 y 1280 px.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { es } from '../../src/copy/es'
import { clearSeededExercises, seedOwnExercise } from './exercises-support'
import { dbQuery, register, resetRateLimits, stubTurnstile, uniqueEmail } from './support'

const t = es.volume

const userOf = (email: string) => `(select id from auth.users where email = '${email}')`

/** Cuatro semanas cerradas con 3 series de press inclinado (pecho directo, tríceps indirecto) y una sesión hoy con 4. */
function seedSessions(email: string) {
  const id = seedOwnExercise(email, {
    name: 'Press inclinado e2e',
    measurement: 'reps_weight',
    primary: ['chest'],
  })
  dbQuery(`update public.exercises set secondary_muscles = array['triceps'] where id = '${id}'`)
  for (const [daysAgo, sets] of [
    [28, 3],
    [21, 3],
    [14, 3],
    [7, 3],
    [0, 4],
  ] as const) {
    dbQuery(
      `select tests.add_session_set(x, 8, 60) from (select tests.add_session_exercise(tests.create_session(${userOf(email)}, current_date - ${daysAgo}, 'completed'), '${id}') as x) q, generate_series(1, ${sets})`,
    )
  }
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

test('sin sesiones realizadas no hay datos inventados', async ({ page }) => {
  await register(page, uniqueEmail('vol-empty'))
  await page.goto('/entrenamiento/volumen')
  await expect(page.getByText(t.empty)).toBeVisible()
})

test('series directas e indirectas, semana en curso y comparación con las anteriores', async ({
  page,
}) => {
  const email = uniqueEmail('vol')
  await register(page, email)
  seedSessions(email)
  await page.goto('/entrenamiento/volumen')

  // La semana en curso es la que se ve primero: 4 series directas de pecho, tríceps indirecto (4 × 0,5 = 2).
  await expect(page.getByText(t.inProgress)).toBeVisible()
  const list = page.getByRole('list', { name: t.title })
  const chest = list.getByRole('listitem').filter({ hasText: t.groups.chest })
  await expect(chest.getByText(t.row.weighted('4'))).toBeVisible()
  const triceps = list.getByRole('listitem').filter({ hasText: t.groups.triceps })
  await expect(triceps.getByText(t.row.weighted('2'))).toBeVisible()
  await expect(page.getByText(t.rule)).toBeVisible()
  await expect(page.getByText(t.warmupNote)).toBeVisible()

  // Una semana cerrada se compara contra el promedio de las anteriores (3 semanas cerradas con sesiones).
  const closed = dbQuery(`select date_trunc('week', current_date - 7)::date`)
  await page.getByLabel(t.weekLabel, { exact: true }).selectOption(closed)
  await expect(page.getByText(t.compare.basis(3))).toBeVisible()
  await expect(chest.getByText(t.compare.similar('3'))).toBeVisible()
  await expect(page.getByText(t.chart.title(t.groups.chest))).toBeVisible()
})

test('con menos semanas cerradas no se compara y otra cuenta no ve el volumen de A', async ({
  page,
}) => {
  const a = uniqueEmail('vol-a')
  await register(page, a)
  seedSessions(a)
  const closed = dbQuery(`select date_trunc('week', current_date - 21)::date`)
  await page.goto('/entrenamiento/volumen')
  await page.getByLabel(t.weekLabel, { exact: true }).selectOption(closed)
  await expect(page.getByText(t.compare.insufficient)).toBeVisible()

  await page.context().clearCookies()
  await page.evaluate(() => window.localStorage.clear())
  await register(page, uniqueEmail('vol-b'))
  await page.goto('/entrenamiento/volumen')
  await expect(page.getByText(t.empty)).toBeVisible()
})

for (const viewport of [
  { width: 375, height: 800 },
  { width: 1280, height: 900 },
]) {
  test(`accesibilidad y sin desplazamiento horizontal a ${viewport.width} px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    const email = uniqueEmail('vol-a11y')
    await register(page, email)
    seedSessions(email)
    await page.goto('/entrenamiento/volumen')
    await expect(page.getByRole('heading', { name: t.title })).toBeVisible()
    await expectNoViolations(page, `volumen ${viewport.width}`)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })
}
