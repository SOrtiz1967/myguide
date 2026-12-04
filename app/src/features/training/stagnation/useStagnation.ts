import { useQueries, useQuery } from '@tanstack/react-query'
import { addDaysTo } from '../../measures/weightSeries'
import { useProfile } from '../../profile/useProfile'
import { useToday } from '../../meals/useToday'
import { fetchExerciseProgress } from '../progress/api'
import { fetchMuscleVolume } from '../volume/api'
import { groupOf } from '../volume/muscleGroups'
import { INDIRECT_WEIGHT } from '../volume/volume'
import { useExercise } from '../../exercises/useExercise'
import { CRITERIA, DEFAULT_LEVEL, FACTOR_BASELINE_WEEKS, type Level } from './config'
import { fetchDismissals, fetchPeriods, fetchRecentExerciseIds, fetchSleepBetween } from './api'
import { evaluateExercise, type Evaluation } from './evaluate'
import { observableFactors, type FactorsResult } from './observableFactors'
import type { TrainingPeriod } from './detectStagnation'

export const stagnationKey = ['training', 'stagnation'] as const

export function usePeriods() {
  return useQuery({ queryKey: [...stagnationKey, 'periods'], queryFn: fetchPeriods })
}

export function useDismissals() {
  return useQuery({ queryKey: [...stagnationKey, 'dismissals'], queryFn: fetchDismissals })
}

/** El nivel de experiencia del perfil; `null` si no lo indicó (entonces rige el intermedio). */
export function useLevel(): { level: Level | null; isPending: boolean } {
  const profile = useProfile()
  return { level: profile.data?.experience ?? null, isPending: profile.isPending }
}

const toPeriods = (
  rows: ReadonlyArray<{ start_date: string; end_date: string }> | undefined,
): TrainingPeriod[] => (rows ?? []).map((row) => ({ start: row.start_date, end: row.end_date }))

export interface StagnationList {
  isPending: boolean
  isError: boolean
  evaluations: Array<Evaluation & { exerciseId: string }>
  level: Level | null
}

/** Evalúa todos los ejercicios con sesiones recientes. Nada se guarda: se calcula en el momento. */
export function useStagnationList(): StagnationList {
  const today = useToday()
  const { level, isPending: levelPending } = useLevel()
  const window = CRITERIA[level ?? DEFAULT_LEVEL].windowWeeks
  const periods = usePeriods()
  const dismissals = useDismissals()
  const ids = useQuery({
    queryKey: [...stagnationKey, 'exercises', window],
    queryFn: () => fetchRecentExerciseIds(addDaysTo(today, -7 * window)),
  })
  const progress = useQueries({
    queries: (ids.data ?? []).map((id) => ({
      queryKey: ['training', 'progress', 'exercise', id],
      queryFn: () => fetchExerciseProgress(id),
    })),
  })

  const pending =
    levelPending ||
    periods.isPending ||
    dismissals.isPending ||
    ids.isPending ||
    progress.some((q) => q.isPending)
  const failed =
    periods.isError || dismissals.isError || ids.isError || progress.some((q) => q.isError)
  if (pending || failed)
    return { isPending: pending && !failed, isError: failed, evaluations: [], level }

  const evaluations = (ids.data ?? []).flatMap((exerciseId, index) => {
    const evaluation = evaluateExercise({
      rows: progress[index]?.data ?? [],
      periods: toPeriods(periods.data),
      dismissalCount:
        dismissals.data?.find((d) => d.exercise_id === exerciseId)?.session_count ?? null,
      level,
      today,
    })
    return evaluation ? [{ ...evaluation, exerciseId }] : []
  })
  return { isPending: false, isError: false, evaluations, level }
}

/** La evaluación de un ejercicio, para su tarjeta. */
export function useExerciseStagnation(
  exerciseId: string,
  rows: Parameters<typeof evaluateExercise>[0]['rows'],
) {
  const today = useToday()
  const { level } = useLevel()
  const periods = usePeriods()
  const dismissals = useDismissals()
  if (periods.isPending || dismissals.isPending) return { isPending: true, evaluation: null }
  const evaluation = evaluateExercise({
    rows,
    periods: toPeriods(periods.data),
    dismissalCount:
      dismissals.data?.find((d) => d.exercise_id === exerciseId)?.session_count ?? null,
    level,
    today,
  })
  return { isPending: false, evaluation }
}

/** Los factores observables del tramo de un estancamiento (solo se piden cuando hay uno). */
export function useFactors(
  exerciseId: string,
  tramo: { from: string; to: string } | null,
  sessions: ReadonlyArray<{ date: string; effort: number | null }>,
): { isPending: boolean; result: FactorsResult | null } {
  const exercise = useExercise(exerciseId)
  const from = tramo ? addDaysTo(tramo.from, -7 * FACTOR_BASELINE_WEEKS) : ''
  const to = tramo?.to ?? ''
  const sleep = useQuery({
    queryKey: [...stagnationKey, 'sleep', from, to],
    queryFn: () => fetchSleepBetween(from, to),
    enabled: tramo !== null,
  })
  const volume = useQuery({
    queryKey: [...stagnationKey, 'volume', from, to],
    queryFn: () => fetchMuscleVolume(from, to),
    enabled: tramo !== null,
  })
  if (!tramo) return { isPending: false, result: null }
  if (sleep.isPending || volume.isPending || exercise.isPending)
    return { isPending: true, result: null }
  const group = groupOf(exercise.data?.primary_muscles?.[0] ?? '')
  const byWeek = new Map<string, number>()
  for (const row of volume.data ?? []) {
    if (group === null || groupOf(row.muscle) !== group) continue
    byWeek.set(
      row.week_start,
      (byWeek.get(row.week_start) ?? 0) + row.direct_sets + INDIRECT_WEIGHT * row.indirect_sets,
    )
  }
  const result = observableFactors({
    from: tramo.from,
    to: tramo.to,
    sleep: sleep.data ?? [],
    sessions,
    weeklyVolume: [...byWeek].map(([weekStart, weighted]) => ({ weekStart, weighted })),
  })
  return { isPending: false, result }
}
