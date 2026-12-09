// Spec 038: cálculos propios del tablero. El resto sale de las mismas funciones que usan las pantallas de detalle.
import { es } from '../../copy/es'
import { addDaysTo } from '../measures/weightSeries'

export const PERIODS = [7, 30, 90] as const
/** «Estable»: el promedio de 7 días cambió ±0,5 % o menos (la fluctuación semanal media ronda el 0,35 %). */
export const STABLE_BAND = 0.005
const MIN_PER_WINDOW = 2

export type WeightTrend = 'stable' | 'up' | 'down' | 'short'

const avg = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length

/** Compara el promedio de los primeros 7 días del período con el de los últimos 7. Nunca con un pesaje aislado. */
export function weightTrend(
  weights: ReadonlyArray<{ date: string; value: number }>,
  from: string,
  today: string,
  days: number,
): { trend: WeightTrend; current: number | null } {
  const recent = weights
    .filter((w) => w.date > addDaysTo(today, -7) && w.date <= today)
    .map((w) => w.value)
  const current = recent.length > 0 ? avg(recent) : null
  const first = weights
    .filter((w) => w.date >= from && w.date < addDaysTo(from, 7))
    .map((w) => w.value)
  if (days < 30 || first.length < MIN_PER_WINDOW || recent.length < MIN_PER_WINDOW) {
    return { trend: 'short', current }
  }
  const change = (avg(recent) - avg(first)) / avg(first)
  if (Math.abs(change) <= STABLE_BAND) return { trend: 'stable', current }
  return { trend: change > 0 ? 'up' : 'down', current }
}

const t = es.progressDashboard

/** Una lectura descriptiva con «mientras»; solo si hay al menos dos cosas que contar. */
export function reading(input: {
  sessions: number
  trend: WeightTrend | null
  records: number
}): string | null {
  const parts: string[] = []
  if (input.sessions > 0) parts.push(t.readings.sessions(input.sessions))
  if (input.records > 0) parts.push(t.readings.records(input.records))
  if (input.trend === 'stable') parts.push(t.readings.weightStable)
  if (input.trend === 'up') parts.push(t.readings.weightUp)
  if (input.trend === 'down') parts.push(t.readings.weightDown)
  return parts.length >= 2 ? t.reading(parts.join(t.join)) : null
}
