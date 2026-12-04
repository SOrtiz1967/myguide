import { isMeasurementType, type MeasurementType } from '../progress/measures'
import type { ProgressRow } from '../progress/series'
import { DEFAULT_LEVEL, type Level } from './config'
import {
  detectStagnation,
  isDismissed,
  type ExerciseKind,
  type StagnationResult,
  type TrainingPeriod,
} from './detectStagnation'

const KIND: Record<MeasurementType, ExerciseKind> = {
  reps_weight: 'weighted',
  reps_bodyweight: 'bodyweight',
  duration: 'duration',
  distance_duration: 'distance',
}

export interface Evaluation {
  name: string
  kind: ExerciseKind
  result: StagnationResult
  /** ¿El aviso está descartado? */
  dismissed: boolean
  /** Sesiones realizadas del ejercicio (para guardar al descartar). */
  totalSessions: number
  /** Esfuerzo promedio (RPE) de cada sesión, para los factores observables. */
  efforts: Array<{ date: string; effort: number | null }>
}

/** Evalúa un ejercicio con sus filas de `exercise_progress`; `null` si no hay filas o el tipo es desconocido. */
export function evaluateExercise(input: {
  rows: readonly ProgressRow[]
  periods: readonly TrainingPeriod[]
  dismissalCount: number | null
  level: Level | null
  today: string
}): Evaluation | null {
  const latest = input.rows.at(-1)
  if (!latest || !isMeasurementType(latest.measurement_type)) return null
  const kind = KIND[latest.measurement_type]
  const result = detectStagnation({
    kind,
    sessions: input.rows.map((row) => ({
      sessionId: row.session_id,
      date: row.session_date,
      sets: row.sets,
    })),
    periods: input.periods,
    level: input.level ?? DEFAULT_LEVEL,
    today: input.today,
  })
  return {
    name: latest.exercise_name,
    kind,
    result,
    dismissed: isDismissed(
      input.dismissalCount === null ? null : { sessionCount: input.dismissalCount },
      input.rows.length,
    ),
    totalSessions: input.rows.length,
    efforts: input.rows.map((row) => {
      const values = row.sets
        .map((s) => s.effort_rpe)
        .filter((v): v is number => typeof v === 'number')
      return {
        date: row.session_date,
        effort: values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length,
      }
    }),
  }
}
