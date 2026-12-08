// Spec 033: detección de «posible estancamiento». Puro y determinista, sin IA. No modifica nada: observa. El resultado
// siempre dice por qué (qué se comparó) y con datos insuficientes no marca nada.
import { addDaysTo } from '../../measures/weightSeries'
import type { SetData } from '../progress/measures'
import {
  BASELINE_MIN,
  BASELINE_TOP,
  CRITERIA,
  DEFAULT_INCREMENT_KG,
  DISMISS_SESSIONS,
  EFFORT_GAIN_RPE,
  VOLUME_GAIN,
  type Level,
} from './config'

export interface StagnationSession {
  sessionId: string
  /** AAAA-MM-DD. */
  date: string
  sets: SetData[]
}

export interface TrainingPeriod {
  start: string
  end: string
}

export type ExerciseKind = 'weighted' | 'bodyweight' | 'duration' | 'distance'

export type StagnationStatus = 'insufficient' | 'progressing' | 'effort_improving' | 'stagnant'

export type InsufficientReason = 'few_sessions' | 'short_span' | 'no_baseline'

export type Improvement = 'weight' | 'reps' | 'volume' | 'duration' | 'distance'

export interface SessionSummary {
  weightKg: number | null
  reps: number | null
  volume: number
  effort: number | null
}

export interface StagnationResult {
  status: StagnationStatus
  reason: InsufficientReason | null
  /** Qué mejoró (en `progressing`). */
  improvement: Improvement | null
  /** Sesiones del tramo comparado y su período. */
  tramo: StagnationSession[]
  from: string | null
  to: string | null
  /** Resumen del mejor anterior y de lo mejor del tramo, para el texto («27,5 kg × 9»). */
  baseline: SessionSummary | null
  best: SessionSummary | null
  /** Sesiones elegibles totales (para el descarte). */
  eligible: number
}

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2
}

const inPeriod = (date: string, periods: readonly TrainingPeriod[]) =>
  periods.some((period) => date >= period.start && date <= period.end)

const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)

/** El resumen de una sesión según el tipo de ejercicio. `volume` es la medida principal de cada tipo. */
export function summarize(kind: ExerciseKind, sets: readonly SetData[]): SessionSummary {
  const efforts = sets.map((s) => s.effort_rpe).filter((v): v is number => typeof v === 'number')
  const effort = efforts.length > 0 ? efforts.reduce((a, b) => a + b, 0) / efforts.length : null
  if (kind === 'duration') {
    const total = sets.reduce((sum, s) => sum + (s.duration_s ?? 0), 0)
    return { weightKg: null, reps: null, volume: total, effort }
  }
  if (kind === 'distance') {
    const total = sets.reduce((sum, s) => sum + (s.distance_km ?? 0), 0)
    return { weightKg: null, reps: null, volume: total, effort }
  }
  if (kind === 'bodyweight') {
    const reps = sets.map((s) => s.reps).filter((v): v is number => typeof v === 'number')
    return {
      weightKg: null,
      reps: reps.length > 0 ? Math.max(...reps) : null,
      volume: reps.reduce((a, b) => a + b, 0),
      effort,
    }
  }
  // Con carga: la serie principal es la de mayor peso y, a igual peso, la de más repeticiones.
  let main: SetData | null = null
  for (const set of sets) {
    if (typeof set.weight_kg !== 'number' || typeof set.reps !== 'number') continue
    if (
      main === null ||
      set.weight_kg > main.weight_kg! ||
      (set.weight_kg === main.weight_kg && set.reps > main.reps!)
    ) {
      main = set
    }
  }
  const volume = sets.reduce(
    (sum, s) =>
      sum +
      (typeof s.weight_kg === 'number' && typeof s.reps === 'number' ? s.weight_kg * s.reps : 0),
    0,
  )
  return { weightKg: main?.weight_kg ?? null, reps: main?.reps ?? null, volume, effort }
}

/** La referencia: la mediana de cada medida de las 2 a 3 mejores sesiones previas (por volumen). */
function baselineOf(previous: SessionSummary[]): SessionSummary {
  const top = [...previous].sort((a, b) => b.volume - a.volume).slice(0, BASELINE_TOP)
  const pick = (values: Array<number | null>): number | null => {
    const present = values.filter((v): v is number => v !== null)
    return present.length === 0 ? null : median(present)
  }
  return {
    weightKg: pick(top.map((s) => s.weightKg)),
    reps: pick(top.map((s) => s.reps)),
    volume: median(top.map((s) => s.volume)),
    effort: pick(top.map((s) => s.effort)),
  }
}

/** ¿Esta sesión mejora con claridad a la referencia? Devuelve en qué, o `null`. */
function improvementOf(
  kind: ExerciseKind,
  session: SessionSummary,
  base: SessionSummary,
  incrementKg: number,
): Improvement | null {
  if (kind === 'duration' || kind === 'distance') {
    return base.volume > 0 && session.volume >= base.volume * (1 + VOLUME_GAIN)
      ? kind === 'duration'
        ? 'duration'
        : 'distance'
      : null
  }
  if (kind === 'weighted') {
    if (
      session.weightKg !== null &&
      base.weightKg !== null &&
      session.weightKg >= base.weightKg + incrementKg
    ) {
      return 'weight'
    }
    if (
      session.weightKg !== null &&
      base.weightKg !== null &&
      session.weightKg >= base.weightKg &&
      session.reps !== null &&
      base.reps !== null &&
      session.reps >= base.reps + 1
    ) {
      return 'reps'
    }
  } else if (session.reps !== null && base.reps !== null && session.reps >= base.reps + 1) {
    return 'reps'
  }
  if (base.volume > 0 && session.volume >= base.volume * (1 + VOLUME_GAIN)) return 'volume'
  return null
}

/** Mismo rendimiento con al menos un punto de RPE menos. */
function effortImproved(
  kind: ExerciseKind,
  session: SessionSummary,
  base: SessionSummary,
): boolean {
  if (session.effort === null || base.effort === null) return false
  if (session.effort > base.effort - EFFORT_GAIN_RPE) return false
  if (kind === 'weighted') {
    return (
      session.weightKg !== null &&
      base.weightKg !== null &&
      session.weightKg >= base.weightKg &&
      session.reps !== null &&
      base.reps !== null &&
      session.reps >= base.reps
    )
  }
  if (kind === 'bodyweight')
    return session.reps !== null && base.reps !== null && session.reps >= base.reps
  return session.volume >= base.volume
}

export interface DetectInput {
  kind: ExerciseKind
  sessions: readonly StagnationSession[]
  periods: readonly TrainingPeriod[]
  level: Level
  today: string
  incrementKg?: number
}

const empty = (
  reason: InsufficientReason,
  eligible: number,
  tramo: StagnationSession[] = [],
): StagnationResult => ({
  status: 'insufficient',
  reason,
  improvement: null,
  tramo,
  from: tramo[0]?.date ?? null,
  to: tramo.at(-1)?.date ?? null,
  baseline: null,
  best: null,
  eligible,
})

export function detectStagnation(input: DetectInput): StagnationResult {
  const criteria = CRITERIA[input.level]
  const windowStart = addDaysTo(input.today, -7 * criteria.windowWeeks)
  const eligible = [...input.sessions]
    .filter((s) => !inPeriod(s.date, input.periods))
    .sort((a, b) => a.date.localeCompare(b.date))
  const inWindow = eligible.filter((s) => s.date >= windowStart && s.date <= input.today)

  if (inWindow.length < criteria.sessions) return empty('few_sessions', eligible.length)
  const tramo = inWindow.slice(-criteria.sessions)
  const first = tramo[0]!
  const span = daysBetween(first.date, tramo.at(-1)!.date)
  if (span < criteria.minWeeks * 7 - 1) return empty('short_span', eligible.length, tramo)

  const previous = eligible.filter((s) => s.date < first.date)
  if (previous.length < BASELINE_MIN) return empty('no_baseline', eligible.length, tramo)

  const base = baselineOf(previous.map((s) => summarize(input.kind, s.sets)))
  const summaries = tramo.map((s) => summarize(input.kind, s.sets))
  const increment = input.incrementKg ?? DEFAULT_INCREMENT_KG

  let improvement: Improvement | null = null
  for (const summary of summaries) {
    improvement = improvementOf(input.kind, summary, base, increment)
    if (improvement) break
  }
  const best = [...summaries].sort((a, b) => b.volume - a.volume)[0] ?? null
  const result = {
    tramo,
    from: first.date,
    to: tramo.at(-1)!.date,
    baseline: base,
    best,
    eligible: eligible.length,
  }
  if (improvement) return { ...result, status: 'progressing', reason: null, improvement }
  if (summaries.some((summary) => effortImproved(input.kind, summary, base))) {
    return { ...result, status: 'effort_improving', reason: null, improvement: null }
  }
  return { ...result, status: 'stagnant', reason: null, improvement: null }
}

export interface Dismissal {
  /** Sesiones realizadas del ejercicio al descartar. */
  sessionCount: number
}

/** Un aviso descartado reaparece cuando pasaron 3 sesiones nuevas más (y sigue sin mejora). */
export const isDismissed = (
  dismissal: Dismissal | null | undefined,
  totalSessions: number,
): boolean => dismissal != null && totalSessions < dismissal.sessionCount + DISMISS_SESSIONS
