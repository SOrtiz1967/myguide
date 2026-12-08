import { es } from '../../../copy/es'
import { formatDuration } from '../trainingText'
import type { ExerciseKind, SessionSummary } from './detectStagnation'
import type { ObservableFactor } from './observableFactors'

const t = es.stagnation
const decimal = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 })
const n = (value: number) => decimal.format(value)

/** «27,5 kg × 9», «12 repeticiones», «1 min» según el tipo: lo que se comparó, en palabras. */
export function describeSummary(kind: ExerciseKind, summary: SessionSummary): string {
  if (kind === 'weighted' && summary.weightKg !== null && summary.reps !== null) {
    return `${n(summary.weightKg)} kg × ${summary.reps}`
  }
  if (kind === 'bodyweight' && summary.reps !== null) return `${summary.reps} repeticiones`
  if (kind === 'duration') return formatDuration(summary.volume)
  if (kind === 'distance') return `${n(summary.volume)} km`
  return `${n(summary.volume)} kg de volumen`
}

const hours = (minutes: number) =>
  `${Math.floor(minutes / 60)} h ${String(Math.round(minutes % 60)).padStart(2, '0')} min`

/** El texto de un factor: una coincidencia con su período y cantidad de datos, sin lenguaje causal. */
export function describeFactor(factor: ObservableFactor): string {
  const c = t.factors
  switch (factor.kind) {
    case 'sleep':
      return c.sleep(
        factor.direction,
        hours(factor.current),
        hours(factor.previous),
        factor.periodDays,
        factor.sampleSize,
      )
    case 'effort':
      return c.effort(factor.direction, n(factor.current), n(factor.previous), factor.sampleSize)
    case 'frequency':
      return c.frequency(factor.direction, n(factor.current), n(factor.previous), factor.periodDays)
    case 'volume':
      return c.volume(factor.direction, n(factor.current), n(factor.previous), factor.sampleSize)
  }
}
