// Spec 034: recuperación y fatiga — chequeo previo y posterior opcional, patrones solo con datos suficientes, señal
// persistente descartable, aislamiento y accesibilidad a 375 y 1280 px.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { es } from '../../src/copy/es'
import { clearSeededExercises, seedOwnExercise } from './exercises-support'
import { dbQuery, register, resetRateLimits, stubTurnstile, uniqueEmail } from './support'

const t = es.recovery
const p = t.page

const userOf = (email: string) => `(select id from auth.users where email = '${email}')`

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

const planned = (email: string) =>
  dbQuery(`select tests.create_session(${userOf(email)}, current_date, 'planned')`)

test('chequeo previo y posterior opcionales: guardar, ver y quitar', async ({ page }) => {
  const email = uniqueEmail('chk')
  await register(page, email)
  const id = planned(email)
  await page.goto(`/entrenamiento/sesion/${id}`)
  const section = page.getByRole('region', { name: t.title })
  await expect(section).toBeVisible()

  // Nada viene elegido; se completan solo dos campos y se guarda.
  await expect(section.getByRole('button', { pressed: true })).toHaveCount(0)
  await section.getByRole('button', { name: t.scaleOption(t.pre.fatigue, 4, 'alta') }).click()
  await section.getByRole('button', { name: t.aches.knees }).click()
  await section.getByRole('button', { name: t.pre.save }).click()
  await expect(section.getByText(t.saved).first()).toBeVisible()
  expect(
    dbQuery(
      `select coalesce(pre_fatigue::text, '-') || '|' || coalesce(pre_energy::text, '-') || '|' || pre_aches::text from public.session_checks where user_id = ${userOf(email)}`,
    ),
  ).toBe('4|-|{knees}')

  // El posterior se suma sin borrar el previo.
  await section
    .getByRole('button', { name: t.scaleOption(t.post.performance, 5, 'muy alto') })
    .click()
  await section.getByRole('button', { name: t.post.completedYes }).click()
  await section.getByRole('button', { name: t.post.save }).click()
  await expect(section.getByText(t.saved).nth(1)).toBeVisible()
  expect(
    dbQuery(
      `select pre_fatigue || '|' || post_performance || '|' || post_completed from public.session_checks where user_id = ${userOf(email)}`,
    ),
  ).toBe('4|5|true')

  // Se conserva al recargar y quitar todo elimina la fila.
  await page.reload()
  await expect(
    page.getByRole('button', { name: t.scaleOption(t.pre.fatigue, 4, 'alta') }),
  ).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: t.scaleOption(t.pre.fatigue, 4, 'alta') }).click()
  await page.getByRole('button', { name: t.aches.knees }).click()
  await page.getByRole('button', { name: t.pre.save }).click()
  await page.getByRole('button', { name: t.scaleOption(t.post.performance, 5, 'muy alto') }).click()
  await page.getByRole('button', { name: t.post.completedYes }).click()
  await page.getByRole('button', { name: t.post.save }).click()
  await expect
    .poll(() =>
      dbQuery(`select count(*) from public.session_checks where user_id = ${userOf(email)}`),
    )
    .toBe('0')
})

test('con pocos datos no se muestra ningún patrón', async ({ page }) => {
  await register(page, uniqueEmail('rec-few'))
  await page.goto('/entrenamiento/recuperacion')
  await expect(page.getByText(p.insufficient)).toBeVisible()
  await expect(page.getByText(p.observed)).toHaveCount(0)
})

test('un patrón de sueño corto con datos suficientes se muestra como relación observada', async ({
  page,
}) => {
  const email = uniqueEmail('rec-pat')
  await register(page, email)
  const a = seedOwnExercise(email, { name: 'Press e2e', measurement: 'reps_weight' })
  const b = seedOwnExercise(email, { name: 'Remo e2e', measurement: 'reps_weight' })
  // 12 sesiones semanales (la última hoy); las sesiones 5, 9 y 12 salen más flojas (80 %) y con sueño corto.
  for (let n = 1; n <= 12; n++) {
    const daysAgo = 7 * (12 - n)
    const low = [5, 9, 12].includes(n)
    const sleep = low ? 300 : 450
    const session = dbQuery(
      `select tests.create_session(${userOf(email)}, current_date - ${daysAgo}, 'completed')`,
    )
    for (const ex of [a, b]) {
      dbQuery(
        `select tests.add_session_set(tests.add_session_exercise('${session}', '${ex}'), 10, ${low ? 40 : 50})`,
      )
    }
    if (n >= 5) {
      dbQuery(
        `insert into public.daily_activity (user_id, kind, value, activity_date, client_request_id) values (${userOf(email)}, 'sleep', ${sleep}, current_date - ${daysAgo}, gen_random_uuid())`,
      )
    }
  }
  await page.goto('/entrenamiento/recuperacion')
  const list = page.getByRole('list', { name: p.title })
  await expect(
    list.getByText(/de 8 sesiones comparables, 3 fueron con menos de 6 horas de sueño/),
  ).toBeVisible()
  await expect(list.getByText(p.observed)).toBeVisible()
})

test('una señal persistente muestra una nota neutral que se puede ocultar', async ({ page }) => {
  const email = uniqueEmail('rec-sig')
  await register(page, email)
  for (const daysAgo of [20, 15, 10, 5, 0]) {
    const session = dbQuery(
      `select tests.create_session(${userOf(email)}, current_date - ${daysAgo}, 'completed')`,
    )
    dbQuery(
      `insert into public.session_checks (session_id, user_id, pre_fatigue, last_request_id) values ('${session}', ${userOf(email)}, 5, gen_random_uuid())`,
    )
  }
  await page.goto('/entrenamiento/recuperacion')
  const note = page.getByRole('note')
  await expect(note.getByText(/fatiga alta en 5 chequeos seguidos/)).toBeVisible()
  await expect(note.getByText(p.signal.suggestion)).toBeVisible()
  await note.getByRole('button', { name: p.signal.dismiss }).click()
  await expect(page.getByText(p.signal.dismissed)).toBeVisible()
  await page.reload()
  await expect(page.getByText(p.signal.dismissed)).toBeVisible()
})

test('otra cuenta no ve el chequeo de A', async ({ page }) => {
  const a = uniqueEmail('chk-a')
  await register(page, a)
  const id = planned(a)
  dbQuery(
    `insert into public.session_checks (session_id, user_id, pre_energy, last_request_id) values ('${id}', ${userOf(a)}, 2, gen_random_uuid())`,
  )
  await page.context().clearCookies()
  await page.evaluate(() => window.localStorage.clear())
  await register(page, uniqueEmail('chk-b'))
  await page.goto(`/entrenamiento/sesion/${id}`)
  await expect(page.getByRole('button', { pressed: true })).toHaveCount(0)
  expect(dbQuery(`select count(*) from public.session_checks where user_id = ${userOf(a)}`)).toBe(
    '1',
  )
})

for (const viewport of [
  { width: 375, height: 800 },
  { width: 1280, height: 900 },
]) {
  test(`accesibilidad y sin desplazamiento horizontal a ${viewport.width} px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    const email = uniqueEmail('rec-a11y')
    await register(page, email)
    const id = planned(email)
    for (const path of [`/entrenamiento/sesion/${id}`, '/entrenamiento/recuperacion']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
      await expectNoViolations(page, `${path} ${viewport.width}`)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(0)
    }
  })
}
