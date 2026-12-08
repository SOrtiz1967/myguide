// Spec 032: récords personales — aviso en la sesión, punto de partida, lista en la evolución del ejercicio,
// recálculo al eliminar el registro de origen, aislamiento y accesibilidad a 375 y 1280 px.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { es } from '../../src/copy/es'
import { clearSeededExercises, seedOwnExercise } from './exercises-support'
import { dbQuery, register, resetRateLimits, stubTurnstile, uniqueEmail } from './support'

const t = es.records

const userOf = (email: string) => `(select id from auth.users where email = '${email}')`

/** Dos sesiones realizadas del mismo ejercicio: 25 kg × 10 hace 14 días y 27,5 kg × 10 hace 7. Devuelve los ids. */
function seedHistory(email: string) {
  const ex = seedOwnExercise(email, { name: 'Press e2e', measurement: 'reps_weight' })
  const ids: string[] = []
  for (const [daysAgo, weight] of [
    [14, 25],
    [7, 27.5],
  ] as const) {
    const session = dbQuery(
      `select tests.create_session(${userOf(email)}, current_date - ${daysAgo}, 'completed')`,
    )
    dbQuery(
      `select tests.add_session_set(tests.add_session_exercise('${session}', '${ex}'), 10, ${weight})`,
    )
    ids.push(session)
  }
  return { ex, first: ids[0]!, second: ids[1]! }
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

test('el primer registro es punto de partida, el segundo es un récord y la lista lo muestra', async ({
  page,
}) => {
  const email = uniqueEmail('rec')
  await register(page, email)
  const { ex, first, second } = seedHistory(email)

  await page.goto(`/entrenamiento/sesion/${first}`)
  const baseline = page.getByRole('status', { name: t.banner.region })
  await expect(baseline.getByText(t.banner.baselineTitle)).toBeVisible()
  await expect(baseline.getByText(t.banner.title, { exact: true })).toHaveCount(0)

  await page.goto(`/entrenamiento/sesion/${second}`)
  const banner = page.getByRole('status', { name: t.banner.region })
  await expect(banner.getByText(t.banner.title, { exact: true })).toBeVisible()
  await expect(banner.getByText(/27,5 kg × 10/).first()).toBeVisible()

  // La lista del ejercicio: el mayor peso vigente, su fecha y la estimación de 1RM rotulada.
  await page.goto(`/ejercicios/${ex}/evolucion`)
  const panel = page.getByRole('region', { name: t.title })
  const maxWeight = panel.getByRole('listitem').filter({
    has: page.getByRole('heading', { name: t.types.max_weight, exact: true }),
  })
  await expect(maxWeight.getByText('27,5 kg × 10')).toBeVisible()
  await expect(panel.getByText(t.e1rm.method)).toBeVisible()
  await expect(panel.getByText(/estimación, ±8%/)).toBeVisible()
})

test('eliminar el registro de origen recalcula los récords', async ({ page }) => {
  const email = uniqueEmail('rec-del')
  await register(page, email)
  const { ex, second } = seedHistory(email)
  dbQuery(`delete from public.session_sets where session_id = '${second}'`)

  await page.goto(`/ejercicios/${ex}/evolucion`)
  const panel = page.getByRole('region', { name: t.title })
  const maxWeight = panel.getByRole('listitem').filter({
    has: page.getByRole('heading', { name: t.types.max_weight, exact: true }),
  })
  await expect(maxWeight.getByText('25 kg × 10')).toBeVisible()
  await expect(panel.getByText(/27,5 kg/)).toHaveCount(0)
})

test('otra cuenta no ve los récords de A', async ({ page }) => {
  const a = uniqueEmail('rec-a')
  await register(page, a)
  const { ex } = seedHistory(a)

  await page.context().clearCookies()
  await page.evaluate(() => window.localStorage.clear())
  await register(page, uniqueEmail('rec-b'))
  await page.goto(`/ejercicios/${ex}/evolucion`)
  await expect(page.getByText(/27,5 kg × 10/)).toHaveCount(0)
})

for (const viewport of [
  { width: 375, height: 800 },
  { width: 1280, height: 900 },
]) {
  test(`accesibilidad y sin desplazamiento horizontal a ${viewport.width} px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    const email = uniqueEmail('rec-a11y')
    await register(page, email)
    const { ex, second } = seedHistory(email)
    for (const path of [`/entrenamiento/sesion/${second}`, `/ejercicios/${ex}/evolucion`]) {
      await page.goto(path)
      await expect(page.getByText(/27,5 kg × 10/).first()).toBeVisible()
      await expectNoViolations(page, `${path} ${viewport.width}`)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(0)
    }
  })
}
