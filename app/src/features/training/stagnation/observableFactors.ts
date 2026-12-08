// Spec 033 (US2): factores observables del mismo período, presentados como coincidencias y nunca como causas. Puro.
// Un factor aparece solo si hay datos suficientes en AMBOS períodos y la diferencia supera su umbral; los que no tienen
// datos se informan como faltantes y nunca se rellenan (Principio V).
import { addDaysTo } from '../../measures/weightSeries'
import { FACTOR_BASELINE_WEEKS, FACTOR_COVERAGE } from './config'

export type FactorKind = 'sleep' | 'volume' | 'effort' | 'frequency'

export type Direction = 'lower' | 'higher'

export interface ObservableFactor {
  kind: FactorKind
  direction: Direction
  /** Valor del tramo y de las semanas anteriores, en la unidad del factor. */
  current: number
  previous: number
  /** Días del tramo y registros que sostienen el dato (período y cantidad de datos). */
  periodDays: number
  sampleSize: number
}

export interface FactorInput {
  /** El tramo del estancamiento, AAAA-MM-DD inclusivo. */
  from: string
  to: string
  /** Minutos de sueño por día con registro. */
  sleep: ReadonlyArray<{ date: string; minutes: number }>
  /** Esfuerzo promedio (RPE) del ejercicio por sesión realizada; `null` si la sesión no lo tiene. */
  sessions: ReadonlyArray<{ date: string; effort: number | null }>
  /** Series ponderadas del grupo principal por semana (lunes) con sesiones (spec 031). */
  weeklyVolume: ReadonlyArray<{ weekStart: string; weighted: number }>
}

/** Diferencia mínima para mencionar un factor (producto, documentada en `research.md`). */
export const SLEEP_MIN_DIFF_MINUTES = 30
export const EFFORT_MIN_DIFF_RPE = 0.5
export const FREQUENCY_MIN_DIFF_PER_WEEK = 1
export const VOLUME_MIN_DIFF_SETS = 3
/** Mínimos de datos por período para un factor de sesiones o semanas. */
const MIN_SESSIONS_WITH_EFFORT = 3
const MIN_WEEKS_VOLUME = 2

const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000) + 1

const avg = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length

const between = <T extends { date: string }>(rows: readonly T[], from: string, to: string) =>
  rows.filter((row) => row.date >= from && row.date <= to)

export interface FactorsResult {
  factors: ObservableFactor[]
  /** Factores sin datos suficientes, para mostrarlos como faltantes. */
  missing: FactorKind[]
}

export function observableFactors(input: FactorInput): FactorsResult {
  const periodDays = daysBetween(input.from, input.to)
  const prevTo = addDaysTo(input.from, -1)
  const prevFrom = addDaysTo(input.from, -7 * FACTOR_BASELINE_WEEKS)
  const prevDays = FACTOR_BASELINE_WEEKS * 7
  const factors: ObservableFactor[] = []
  const missing: FactorKind[] = []

  // Sueño: al menos el 70 % de los días con dato en ambos períodos.
  const sleepNow = between(input.sleep, input.from, input.to)
  const sleepPrev = between(input.sleep, prevFrom, prevTo)
  if (
    sleepNow.length / periodDays >= FACTOR_COVERAGE &&
    sleepPrev.length / prevDays >= FACTOR_COVERAGE
  ) {
    const current = avg(sleepNow.map((r) => r.minutes))
    const previous = avg(sleepPrev.map((r) => r.minutes))
    if (Math.abs(current - previous) >= SLEEP_MIN_DIFF_MINUTES) {
      factors.push({
        kind: 'sleep',
        direction: current < previous ? 'lower' : 'higher',
        current,
        previous,
        periodDays,
        sampleSize: sleepNow.length,
      })
    }
  } else missing.push('sleep')

  // Esfuerzo: al menos 3 sesiones con esfuerzo en cada período.
  const effortNow = between(input.sessions, input.from, input.to).filter((s) => s.effort !== null)
  const effortPrev = between(input.sessions, prevFrom, prevTo).filter((s) => s.effort !== null)
  if (
    effortNow.length >= MIN_SESSIONS_WITH_EFFORT &&
    effortPrev.length >= MIN_SESSIONS_WITH_EFFORT
  ) {
    const current = avg(effortNow.map((s) => s.effort!))
    const previous = avg(effortPrev.map((s) => s.effort!))
    if (Math.abs(current - previous) >= EFFORT_MIN_DIFF_RPE) {
      factors.push({
        kind: 'effort',
        direction: current < previous ? 'lower' : 'higher',
        current,
        previous,
        periodDays,
        sampleSize: effortNow.length,
      })
    }
  } else missing.push('effort')

  // Frecuencia del ejercicio: sesiones por semana (hace falta alguna sesión previa).
  const sessionsNow = between(input.sessions, input.from, input.to)
  const sessionsPrev = between(input.sessions, prevFrom, prevTo)
  if (sessionsNow.length > 0 && sessionsPrev.length > 0) {
    const current = sessionsNow.length / (periodDays / 7)
    const previous = sessionsPrev.length / FACTOR_BASELINE_WEEKS
    if (Math.abs(current - previous) >= FREQUENCY_MIN_DIFF_PER_WEEK) {
      factors.push({
        kind: 'frequency',
        direction: current < previous ? 'lower' : 'higher',
        current,
        previous,
        periodDays,
        sampleSize: sessionsNow.length,
      })
    }
  } else missing.push('frequency')

  // Volumen semanal del grupo principal: al menos 2 semanas con sesiones en cada período.
  const weeksNow = input.weeklyVolume.filter(
    (w) => w.weekStart >= addDaysTo(input.from, -6) && w.weekStart <= input.to,
  )
  const weeksPrev = input.weeklyVolume.filter(
    (w) => w.weekStart >= prevFrom && w.weekStart < addDaysTo(input.from, -6),
  )
  if (weeksNow.length >= MIN_WEEKS_VOLUME && weeksPrev.length >= MIN_WEEKS_VOLUME) {
    const current = avg(weeksNow.map((w) => w.weighted))
    const previous = avg(weeksPrev.map((w) => w.weighted))
    if (Math.abs(current - previous) >= VOLUME_MIN_DIFF_SETS) {
      factors.push({
        kind: 'volume',
        direction: current < previous ? 'lower' : 'higher',
        current,
        previous,
        periodDays,
        sampleSize: weeksNow.length,
      })
    }
  } else missing.push('volume')

  return { factors, missing }
}
