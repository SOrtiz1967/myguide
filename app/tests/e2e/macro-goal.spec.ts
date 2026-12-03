// Spec 027: propuesta de macros, confirmación, historial, revisión con datos reales, aislamiento y accesibilidad.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { es } from '../../src/copy/es'
import { dbQuery, register, resetRateLimits, stubTurnstile, uniqueEmail } from './support'

const m = es.plan.macros
const r = m.review

const userOf = (email: string) => `(select id from auth.users where email = '${email}')`
const count = (email: string, where = 'true') =>
  dbQuery(`select count(*) from public.macro_goals where user_id = ${userOf(email)} and ${where}`)
const today = () => new Intl.DateTimeFormat('en-CA').format(new Date())

/** Perfil completo y un peso: lo que necesita el cálculo (el recorrido del primer ingreso ya se omite en `register`). */
function seedProfile(email: string) {
  dbQuery(
    `set session_replication_role = replica; update public.profiles set sex = 'male', birth_date = '1996-01-01', height_cm = 180, job_activity = 'mixed', training_days = 4, experience = 'intermediate', goal_type = 'fat_loss' where user_id = ${userOf(email)}`,
  )
  dbQuery(
    `insert into public.body_measurements (user_id, kind, value, measured_on, client_request_id) values (${userOf(email)}, 'weight', 80, current_date, gen_random_uuid())`,
  )
}

/** Seis semanas de datos: un pesaje cada tres días que baja unos 0,4 kg por semana y comida todos los días. */
function seedHistory(email: string) {
  dbQuery(`delete from public.body_measurements where user_id = ${userOf(email)}`)
  dbQuery(
    `insert into public.body_measurements (user_id, kind, value, measured_on, client_request_id) select ${userOf(email)}, 'weight', round((80 - 0.4 * (42 - g) / 7.0)::numeric, 1), current_date - g, gen_random_uuid() from generate_series(42, 1, -3) g`,
  )
  dbQuery(
    `select tests.create_manual_entry(${userOf(email)}, current_date - g, 'lunch', 'Comida e2e', 500) from generate_series(1, 42) g`,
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

test.beforeEach(async ({ page }) => {
  test.setTimeout(150_000)
  resetRateLimits()
  await stubTurnstile(page)
})

test('proponer, confirmar, ver el historial y quitar; el día muestra el progreso', async ({
  page,
}) => {
  const email = uniqueEmail('macro')
  await register(page, email)
  seedProfile(email)
  await page.goto('/plan')

  // La propuesta son rangos con su método; nada se guarda hasta confirmar.
  await expect(page.getByRole('heading', { name: m.title })).toBeVisible()
  await expect(page.getByText(/Proteína: \d+ a \d+ g/)).toBeVisible()
  await expect(page.getByText(m.renal)).toBeVisible()
  expect(count(email)).toBe('0')

  await page.getByRole('button', { name: m.confirm }).click()
  await expect(page.getByText(m.saved)).toBeVisible()
  expect(count(email)).toBe('1')
  expect(
    dbQuery(
      `select method || '|' || (inputs ->> 'goal') || '|' || (protein_min_g <= protein_max_g)::text from public.macro_goals where user_id = ${userOf(email)}`,
    ),
  ).toBe('formula_015|fat_loss|true')

  // Los rangos vigentes se ven y se conservan al recargar.
  await page.reload()
  await expect(page.getByRole('heading', { name: m.current })).toBeVisible()

  // El día de comidas muestra el progreso contra el objetivo.
  dbQuery(
    `select tests.create_manual_entry(${userOf(email)}, current_date, 'lunch', 'Almuerzo e2e', 700)`,
  )
  await page.goto(`/comidas/${today()}`)
  await expect(page.getByRole('region', { name: es.meals.macroProgress.title })).toBeVisible()

  // Quitar agrega una fila; no borra la anterior ni cambia el objetivo calórico.
  await page.goto('/plan')
  await page.getByRole('button', { name: m.remove }).click()
  await expect(page.getByText(m.removed)).toBeVisible()
  expect(count(email)).toBe('2')
  expect(count(email, 'protein_min_g is null')).toBe('1')
  expect(dbQuery(`select count(*) from public.energy_goals where user_id = ${userOf(email)}`)).toBe(
    '0',
  )
})

test('la revisión no concluye con pocos datos y, con seis semanas, compara la tendencia', async ({
  page,
}) => {
  const email = uniqueEmail('macro-rev')
  await register(page, email)
  seedProfile(email)
  await page.goto('/plan')
  await expect(page.getByText(r.insufficient)).toBeVisible()
  await expect(page.getByText(r.needs.weighIns!)).toBeVisible()

  seedHistory(email)
  await page.reload()
  await expect(page.getByText(r.coherent)).toBeVisible()
  await expect(page.getByText(r.nothingChanges)).toBeVisible()
  // Revisar no cambia nada por sí sola.
  expect(count(email)).toBe('0')
})

test('otra cuenta no ve los rangos de A', async ({ page }) => {
  const a = uniqueEmail('macro-a')
  await register(page, a)
  seedProfile(a)
  await page.goto('/plan')
  await page.getByRole('button', { name: m.confirm }).click()
  await expect(page.getByText(m.saved)).toBeVisible()
  expect(count(a)).toBe('1')

  await page.context().clearCookies()
  await page.evaluate(() => window.localStorage.clear())
  const b = uniqueEmail('macro-b')
  await register(page, b)
  seedProfile(b)
  await page.goto('/plan')
  await expect(page.getByRole('heading', { name: m.current })).toHaveCount(0)
  expect(count(b)).toBe('0')
})

for (const viewport of [
  { width: 375, height: 800 },
  { width: 1280, height: 900 },
]) {
  test(`accesibilidad y sin desplazamiento horizontal a ${viewport.width} px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    const email = uniqueEmail('macro-a11y')
    await register(page, email)
    seedProfile(email)
    await page.goto('/plan')
    await expect(page.getByRole('heading', { name: m.title })).toBeVisible()
    await expectNoViolations(page, `plan ${viewport.width}`)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })
}
