// Spec 026: macros por comida de punta a punta con una comida estimada por IA. La respuesta de `estimate-meal` se simula en el
// navegador; lo que se guarda y se recalcula pasa por la base de datos real.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page, type Route } from '@playwright/test'
import { es } from '../../src/copy/es'
import { dbQuery, register, resetRateLimits, stubTurnstile, uniqueEmail } from './support'

const ai = es.meals.ai
const scale = es.meals.estimateScale

const ITEMS = [
  {
    name: 'Milanesa al horno',
    quantity_text: '2 unidades',
    energy_kcal: 520,
    protein_g: 44,
    carbs_g: 30,
    fat_g: 24,
  },
  {
    name: 'Puré',
    quantity_text: null,
    energy_kcal: 180,
    protein_g: null,
    carbs_g: null,
    fat_g: null,
  },
]

const userOf = (email: string) => `(select id from auth.users where email = '${email}')`
const entries = (email: string, column: string, where = 'true') =>
  dbQuery(`select ${column} from public.meal_entries where user_id = ${userOf(email)} and ${where}`)
const today = () => new Intl.DateTimeFormat('en-CA').format(new Date())

async function stubEstimate(page: Page) {
  await page.route('**/functions/v1/estimate-meal', async (route: Route) => {
    const request = route.request()
    const headers = {
      'access-control-allow-origin': request.headers()['origin'] ?? '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': 'POST, OPTIONS',
      vary: 'origin',
    }
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    return route.fulfill({
      status: 200,
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ items: ITEMS, cached: false }),
    })
  })
}

async function confirmEstimate(page: Page) {
  await page.goto(`/comidas/${today()}/agregar?comida=lunch`)
  await page.getByRole('button', { name: ai.open }).click()
  await page.getByLabel(ai.textLabel).fill('2 milanesas al horno con puré')
  await page.getByRole('button', { name: ai.estimate, exact: true }).click()
  await expect(page.getByRole('heading', { name: ai.review.title })).toBeVisible()
  await page.getByRole('button', { name: ai.review.confirm }).click()
  await expect(page.getByText(es.meals.addedTo.lunch)).toBeVisible()
}

async function expectNoViolations(page: Page, name: string) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  const serious = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  )
  expect(
    serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`),
    name,
  ).toEqual([])
}

test.beforeEach(async ({ page }) => {
  test.setTimeout(180_000)
  resetRateLimits()
  await stubTurnstile(page)
})

test('la estimación se conserva, se ajusta la cantidad sin IA y se puede volver a ella', async ({
  page,
}) => {
  const email = uniqueEmail('macros')
  await register(page, email)
  await stubEstimate(page)
  await confirmEstimate(page)

  // La estimación original quedó guardada; el puré, sin proteínas, no las tiene (no son 0).
  expect(
    entries(email, `original_estimate ->> 'energy_kcal'`, `food_name = 'Milanesa al horno'`),
  ).toBe('520')
  expect(entries(email, `original_estimate ? 'protein_g'`, `food_name = 'Puré'`)).toBe('f')

  // El total del día no muestra fibra ni sodio (nadie los informó) y marca lo parcial.
  const lunch = page.getByRole('region', { name: es.meals.names.lunch })
  await expect(lunch.getByText(es.meals.nutrients.fiber_g)).toHaveCount(0)
  await expect(lunch.getByText(es.meals.nutrients.sodium_mg)).toHaveCount(0)
  await expect(lunch.getByText(/al menos 44 g · falta en 1 ítem/)).toBeVisible()

  // Ajustar a la mitad: se recalcula desde la original, sin llamar a la IA.
  await lunch.getByRole('link', { name: /Milanesa al horno/ }).click()
  await page.getByLabel(scale.label).fill('0,5')
  await page.getByRole('button', { name: scale.apply }).click()
  await expect(page.getByText(es.meals.entry.saved)).toBeVisible()
  expect(entries(email, 'energy_kcal::int', `food_name = 'Milanesa al horno'`)).toBe('260')
  expect(entries(email, 'protein_g::int', `food_name = 'Milanesa al horno'`)).toBe('22')
  expect(
    entries(email, `original_estimate ->> 'energy_kcal'`, `food_name = 'Milanesa al horno'`),
  ).toBe('520')
  expect(entries(email, 'origin', `food_name = 'Milanesa al horno'`)).toBe('estimated')

  // Volver a la estimación original.
  await page.getByRole('button', { name: scale.reset }).click()
  await expect(async () => {
    expect(entries(email, 'energy_kcal::int', `food_name = 'Milanesa al horno'`)).toBe('520')
  }).toPass()
  expect(entries(email, 'quantity_text', `food_name = 'Milanesa al horno'`)).toBe('2 unidades')

  // El día suma lo mismo que las comidas.
  await page.goto(`/comidas/${today()}`)
  const total = page.getByRole('region', { name: es.meals.day.total })
  await expect(total.getByText('700 kcal')).toBeVisible()
})

for (const viewport of [
  { width: 375, height: 800 },
  { width: 1280, height: 900 },
]) {
  test(`accesibilidad y sin desplazamiento horizontal a ${viewport.width} px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    const email = uniqueEmail('macros-a11y')
    await register(page, email)
    await stubEstimate(page)
    await confirmEstimate(page)
    const check = async (name: string) => {
      await expectNoViolations(page, name)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow, name).toBeLessThanOrEqual(0)
    }
    await check('día')
    await page.getByRole('link', { name: /Milanesa al horno/ }).click()
    await expect(page.getByLabel(scale.label)).toBeVisible()
    await check('detalle del ítem estimado')
  })
}

test('otra cuenta no ve la estimación original', async ({ page }) => {
  const a = uniqueEmail('macros-a')
  await register(page, a)
  await stubEstimate(page)
  await confirmEstimate(page)
  expect(entries(a, 'count(*)', 'original_estimate is not null')).toBe('2')
  await page.context().clearCookies()
  await page.evaluate(() => window.localStorage.clear())
  const b = uniqueEmail('macros-b')
  await register(page, b)
  await page.goto(`/comidas/${today()}`)
  await expect(page.getByText('Milanesa al horno')).toHaveCount(0)
  expect(entries(b, 'count(*)')).toBe('0')
})
