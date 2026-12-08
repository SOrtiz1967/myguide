// Spec 029: esfuerzo (RIR/RPE) y nota por serie de punta a punta: cargar, terminar, reabrir, cambiar de escala,
// series sin esfuerzo y accesibilidad a 375 y 1280 px.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { es } from '../../src/copy/es'
import { clearSeededExercises, seedOwnExercise } from './exercises-support'
import { dbQuery, register, resetRateLimits, stubTurnstile, uniqueEmail } from './support'

const t = es.training
const e = t.editor
const s = t.setEffort
const a = es.athlete

const userOf = (email: string) => `(select id from auth.users where email = '${email}')`
const card = (page: Page, name: string) => page.getByRole('article', { name })
const field = (page: Page, label: string, n: number) =>
  card(page, 'Press e2e').getByLabel(e.fieldOfSet(label, n))
const openPicker = (page: Page, n: number) =>
  card(page, 'Press e2e').getByRole('button', { name: new RegExp(`^${s.open(n)}`) })

async function addPress(page: Page) {
  await page.goto('/entrenamiento')
  await page.getByRole('button', { name: t.home.startEmpty }).click()
  await expect(page.getByRole('button', { name: e.finish })).toBeVisible()
  await page.getByRole('button', { name: e.addExercise }).click()
  const dialog = page.getByRole('dialog', { name: t.picker.title })
  await dialog.getByLabel(t.picker.searchLabel).fill('press e2e')
  await dialog.getByRole('button', { name: /Press e2e/ }).click()
  await expect(card(page, 'Press e2e')).toBeVisible()
}

async function fillSet(page: Page, n: number) {
  await field(page, t.fields.reps, n).fill('8')
  await field(page, t.fields.weight_kg, n).fill('60')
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

test('cargar el esfuerzo por serie, terminar, reabrir y cambiar de escala sin alterar lo guardado', async ({
  page,
}) => {
  const email = uniqueEmail('effort')
  await register(page, email)
  seedOwnExercise(email, { name: 'Press e2e', measurement: 'reps_weight' })
  await addPress(page)

  // Serie 1 con 2 RIR y una nota; serie 2 con 0 RIR; serie 3 sin esfuerzo (no se completa sola).
  await fillSet(page, 1)
  await openPicker(page, 1).click()
  await page.getByRole('button', { name: '2 RIR' }).click()
  await openPicker(page, 1).click()
  await page.getByLabel(new RegExp(s.note)).fill('se movió rápido')
  await openPicker(page, 1).click()

  await card(page, 'Press e2e').getByRole('button', { name: e.addSet }).click()
  await fillSet(page, 2)
  await openPicker(page, 2).click()
  await page.getByRole('button', { name: '0 RIR' }).click()

  await card(page, 'Press e2e').getByRole('button', { name: e.addSet }).click()
  await fillSet(page, 3)
  await expect(openPicker(page, 3)).toHaveText(s.button)

  await expect(page.getByRole('status').first()).toHaveText(t.saveIndicator.saved, {
    timeout: 15_000,
  })
  await page.getByRole('button', { name: e.finish }).click()

  // Lo guardado está en RPE y la serie sin esfuerzo quedó nula.
  expect(
    dbQuery(
      `select string_agg(coalesce(effort_rpe::text, 'null') || '|' || coalesce(note, 'null'), ' ; ' order by position) from public.session_sets where user_id = ${userOf(email)}`,
    ),
  ).toBe('8.0|se movió rápido ; 10.0|null ; null|null')

  // El resumen muestra la escala preferida (RIR por defecto), dice «sin dato» donde falta y distingue las series.
  await expect(page.getByText('8 repeticiones · 60 kg · 2 RIR')).toBeVisible()
  await expect(page.getByText('8 repeticiones · 60 kg · 0 RIR')).toBeVisible()
  await expect(page.getByText(`8 repeticiones · 60 kg · ${s.effortMissing}`)).toBeVisible()

  // Cambiar la escala solo cambia cómo se ve.
  await page.goto('/perfil/atleta')
  await page.getByLabel(a.preferences.effortScales.rpe).check()
  await page.getByRole('button', { name: a.preferences.save }).click()
  await expect(page.getByText(a.preferences.saved)).toBeVisible()
  await page.goBack()
  await page.reload()
  await expect(page.getByText('8 repeticiones · 60 kg · RPE 8')).toBeVisible()
  await expect(page.getByText('8 repeticiones · 60 kg · RPE 10')).toBeVisible()
  expect(
    dbQuery(
      `select string_agg(coalesce(effort_rpe::text, 'null'), ',' order by position) from public.session_sets where user_id = ${userOf(email)}`,
    ),
  ).toBe('8.0,10.0,null')
})

test('una serie con solo esfuerzo no se guarda y el esfuerzo del ejercicio sigue aparte', async ({
  page,
}) => {
  const email = uniqueEmail('effort')
  await register(page, email)
  seedOwnExercise(email, { name: 'Press e2e', measurement: 'reps_weight' })
  await addPress(page)

  await fillSet(page, 1)
  await card(page, 'Press e2e').getByRole('button', { name: e.addSet }).click()
  await openPicker(page, 2).click()
  await page.getByRole('button', { name: '1 RIR' }).click()
  await expect(
    card(page, 'Press e2e').getByLabel(t.editor.effortOfExercise('Press e2e')),
  ).toBeVisible()
  await expect(page.getByRole('status').first()).toHaveText(t.saveIndicator.saved, {
    timeout: 15_000,
  })
  expect(dbQuery(`select count(*) from public.session_sets where user_id = ${userOf(email)}`)).toBe(
    '1',
  )
})

for (const viewport of [
  { width: 375, height: 800 },
  { width: 1280, height: 900 },
]) {
  test(`accesibilidad y sin desplazamiento horizontal con el selector abierto a ${viewport.width} px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    const email = uniqueEmail('effort-a11y')
    await register(page, email)
    seedOwnExercise(email, { name: 'Press e2e', measurement: 'reps_weight' })
    await addPress(page)
    await fillSet(page, 1)
    await openPicker(page, 1).click()
    await expect(page.getByRole('button', { name: '2 RIR' })).toBeVisible()

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    const serious = results.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical',
    )
    expect(
      serious.map(
        (v) => `${v.id}: ${v.help} ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`,
      ),
    ).toEqual([])
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
    const box = await page.getByRole('button', { name: '2 RIR' }).boundingBox()
    expect(box!.height).toBeGreaterThanOrEqual(44)
  })
}
