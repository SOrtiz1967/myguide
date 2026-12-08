import type { GoalType } from '../profile/api'
import { addDaysTo, daysBetween } from '../measures/weightSeries'

// Revisión del objetivo con datos reales (spec 027, FR-006 y FR-013). Puro y determinista. Compara la TENDENCIA del peso
// (promedio de 7 días al inicio y al final de la ventana) con lo que se espera del objetivo; nunca un pesaje suelto.
// Los umbrales son criterios de producto declarados, no estudios: no hay evidencia que fije un valor único.

/** Ventana mínima de datos: 6 semanas, 8 pesajes y comida registrada en el 70 % de los días. */
export const MIN_WEEKS = 6
export const MIN_WEIGHINS = 8
export const MIN_FOOD_DAYS_SHARE = 0.7
/** Pesajes mínimos en cada extremo para que el promedio de 7 días sea un promedio y no un dato suelto. */
export const MIN_EDGE_WEIGHINS = 2
export const AVERAGE_DAYS = 7
/** «Peso estable»: el promedio de 7 días varía menos de ±0,5 % en la ventana. */
export const STABLE_BAND_PCT = 0.5

/** Cambio semanal de peso esperado (en % del peso inicial) por objetivo; criterio de producto. */
export const EXPECTED_WEEKLY_PCT: Record<GoalType, { min: number; max: number }> = {
  muscle_gain: { min: 0.1, max: 0.5 },
  fat_loss: { min: -1, max: -0.2 },
  recomposition: { min: -0.1, max: 0.1 },
}

export interface ReviewInput {
  goal: GoalType
  today: string
  weights: { date: string; value: number }[]
  /** Días (terminados) con al menos una comida confirmada. */
  foodDays: string[]
}

export interface ReviewEvidence {
  from: string
  to: string
  weeks: number
  weighIns: number
  foodDays: number
  /** Días de la ventana (terminados) contra los que se mide la cobertura de comidas. */
  windowDays: number
  startAverage: number | null
  endAverage: number | null
  /** Cambio del promedio de 7 días entre el inicio y el final, en % del inicial. */
  changePct: number | null
  weeklyPct: number | null
  expected: { min: number; max: number }
  stable: boolean | null
}

export type ReviewStatus = 'insufficient' | 'coherent' | 'suggest_review'

export interface ReviewResult {
  status: ReviewStatus
  evidence: ReviewEvidence
  /** Qué falta cuando no hay información suficiente. */
  missing: { weeks: boolean; weighIns: boolean; foodDays: boolean; edges: boolean }
}

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length
const round = (value: number, digits: number) => Math.round(value * 10 ** digits) / 10 ** digits

export function reviewGoal(input: ReviewInput): ReviewResult {
  const to = addDaysTo(input.today, -1)
  const from = addDaysTo(input.today, -MIN_WEEKS * 7)
  const inWindow = input.weights
    .filter((w) => w.date >= from && w.date <= to)
    .sort((a, b) => a.date.localeCompare(b.date))
  const first = inWindow[0]?.date ?? null
  const last = inWindow.at(-1)?.date ?? null
  const spanDays = first && last ? daysBetween(first, last) + 1 : 0
  const windowDays = MIN_WEEKS * 7
  const foodDays = new Set(input.foodDays.filter((d) => d >= from && d <= to)).size

  const start = inWindow.filter((w) => daysBetween(w.date, first ?? w.date) < AVERAGE_DAYS)
  const end = inWindow.filter((w) => daysBetween(w.date, last ?? w.date) < AVERAGE_DAYS)

  const missing = {
    weeks: spanDays < windowDays - AVERAGE_DAYS + 1,
    weighIns: inWindow.length < MIN_WEIGHINS,
    foodDays: foodDays < Math.ceil(windowDays * MIN_FOOD_DAYS_SHARE),
    edges: start.length < MIN_EDGE_WEIGHINS || end.length < MIN_EDGE_WEIGHINS,
  }
  const enough = !missing.weeks && !missing.weighIns && !missing.foodDays && !missing.edges

  const startAverage = start.length > 0 ? mean(start.map((w) => w.value)) : null
  const endAverage = end.length > 0 ? mean(end.map((w) => w.value)) : null
  const expected = EXPECTED_WEEKLY_PCT[input.goal]
  const base = {
    from,
    to,
    weeks: round(spanDays / 7, 1),
    weighIns: inWindow.length,
    foodDays,
    windowDays,
    expected,
  }
  if (!enough || startAverage === null || endAverage === null) {
    return {
      status: 'insufficient',
      missing,
      evidence: {
        ...base,
        startAverage,
        endAverage,
        changePct: null,
        weeklyPct: null,
        stable: null,
      },
    }
  }

  // Semanas entre el centro del promedio inicial y el del final.
  const center = (points: typeof start) =>
    points.reduce((s, p) => s + daysBetween(p.date, from), 0) / points.length
  const weeks = Math.max(1, (center(end) - center(start)) / 7)
  const changePct = ((endAverage - startAverage) / startAverage) * 100
  const weeklyPct = changePct / weeks
  const stable = Math.abs(changePct) <= STABLE_BAND_PCT

  const coherent =
    input.goal === 'recomposition' ? stable : weeklyPct >= expected.min && weeklyPct <= expected.max
  return {
    status: coherent ? 'coherent' : 'suggest_review',
    missing,
    evidence: {
      ...base,
      startAverage: round(startAverage, 2),
      endAverage: round(endAverage, 2),
      changePct: round(changePct, 2),
      weeklyPct: round(weeklyPct, 2),
      stable,
    },
  }
}
