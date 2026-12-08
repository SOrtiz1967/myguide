// Spec 037: reglas deterministas sobre resultados que ya calculan otras pantallas. Nunca sugieren comer menos, saltear
// comidas ni compensar: la única regla de nutrición mira si la proteína queda por debajo del rango propio.
import { es } from '../../copy/es'

export type Area = 'training' | 'volume' | 'recovery' | 'nutrition'
export type Confidence = 'high' | 'medium' | 'low'

export interface Recommendation {
  /** Cambia cuando cambian los datos: ignorar una no esconde la siguiente. */
  id: string
  area: Area
  headline: string
  origin: string
  period: string
  confidence: Confidence
  action: string
}

export interface RuleInput {
  exercises: Array<{
    name: string
    status: 'stagnant' | 'progressing'
    sessions: number
    totalSessions: number
  }>
  lowVolume: Array<{ group: string; weighted: number; weeksWithSessions: number }>
  adherence: { percent: number; weeks: number; sessions: number } | null
  signal: { checks: number; days: number } | null
  protein: { average: number; min: number; days: number } | null
}

export const MAX_VISIBLE = 5
export const MAX_PER_AREA = 2
export const ADHERENCE_FLOOR = 80
export const MIN_PROTEIN_DAYS = 5

/** Alta: 4 semanas y 10 registros. Media: 2 semanas y 6. Baja: menos. */
export function confidenceOf(weeks: number, records: number): Confidence {
  if (weeks >= 4 && records >= 10) return 'high'
  if (weeks >= 2 && records >= 6) return 'medium'
  return 'low'
}

const t = es.recommendations
const decimal = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 })
const RANK: Record<Confidence, number> = { high: 0, medium: 1, low: 2 }

export function recommend(input: RuleInput): Recommendation[] {
  const list: Array<Omit<Recommendation, 'id'>> = []
  if (input.signal) {
    list.push({
      area: 'recovery',
      headline: t.signal.headline,
      origin: t.signal.origin(input.signal.checks, input.signal.days),
      period: t.periods.days(input.signal.days),
      confidence: confidenceOf(input.signal.days / 7, input.signal.checks),
      action: t.signal.action,
    })
  }
  // Primero lo que no avanza; después lo que mejora.
  for (const e of [...input.exercises].sort(
    (a, b) => b.status.localeCompare(a.status) || a.name.localeCompare(b.name),
  )) {
    const copy = t[e.status]
    list.push({
      area: 'training',
      headline: copy.headline(e.name),
      origin: copy.origin(e.sessions),
      period: t.periods.weeks(12),
      confidence: confidenceOf(4, e.totalSessions),
      action: copy.action,
    })
  }
  if (input.adherence && input.adherence.percent < ADHERENCE_FLOOR) {
    list.push({
      area: 'training',
      headline: t.adherence.headline,
      origin: t.adherence.origin(`${decimal.format(input.adherence.percent)} %`),
      period: t.periods.weeks(input.adherence.weeks),
      confidence: confidenceOf(input.adherence.weeks, input.adherence.sessions),
      action: t.adherence.action,
    })
  }
  for (const v of input.lowVolume) {
    list.push({
      area: 'volume',
      headline: t.lowVolume.headline(v.group),
      origin: t.lowVolume.origin(decimal.format(v.weighted)),
      period: t.periods.weeks(1),
      confidence: confidenceOf(v.weeksWithSessions, v.weeksWithSessions * 3),
      action: t.lowVolume.action,
    })
  }
  if (
    input.protein &&
    input.protein.days >= MIN_PROTEIN_DAYS &&
    input.protein.average < input.protein.min
  ) {
    list.push({
      area: 'nutrition',
      headline: t.protein.headline,
      origin: t.protein.origin(
        decimal.format(input.protein.average),
        decimal.format(input.protein.min),
        input.protein.days,
      ),
      period: t.periods.days(14),
      confidence: confidenceOf(2, input.protein.days),
      action: t.protein.action,
    })
  }
  return list.map((r) => ({ ...r, id: `${r.area}|${r.headline}|${r.origin}` }))
}

/** Lo que se muestra: sin áreas ocultas ni ignoradas, ordenado por confianza, máximo 5 y 2 por área. */
export function visible(
  all: readonly Recommendation[],
  hiddenAreas: readonly string[],
  ignored: readonly string[],
): Recommendation[] {
  const perArea = new Map<Area, number>()
  return [...all]
    .filter((r) => !hiddenAreas.includes(r.area) && !ignored.includes(r.id))
    .sort((a, b) => RANK[a.confidence] - RANK[b.confidence])
    .filter((r) => {
      const n = perArea.get(r.area) ?? 0
      perArea.set(r.area, n + 1)
      return n < MAX_PER_AREA
    })
    .slice(0, MAX_VISIBLE)
}
