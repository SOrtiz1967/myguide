import { useQuery } from '@tanstack/react-query'
import { useExercise } from '../../exercises/useExercise'
import { useToday } from '../../meals/useToday'
import { fetchExerciseHistory } from '../api'
import { fetchProgressionSetting } from './api'
import { isLowerBody, kindOf, type ProgressionKind, type ProgressionSetting } from './defaults'
import { suggestNext, type SessionData, type Suggestion } from './suggestNext'
import type { MeasurementType } from '../../exercises/exerciseLists'

export const progressionKey = (exerciseId: string) =>
  ['training', 'progression', exerciseId] as const

/** Cuántas sesiones se piden: sobra para la ventana de 8 semanas y el historial mínimo. */
const HISTORY_SESSIONS = 8

export interface SuggestionState {
  isPending: boolean
  isError: boolean
  kind: ProgressionKind
  setting: ProgressionSetting | null
  suggestion: Suggestion | null
}

/**
 * La sugerencia para el próximo entrenamiento de un ejercicio (spec 030): lee las últimas sesiones realizadas y el
 * criterio de la persona, y la calcula en el momento. Nunca se guarda.
 */
export function useSuggestion(
  exerciseId: string,
  measurementType: MeasurementType,
  excludeSessionId: string | null = null,
): SuggestionState {
  const today = useToday()
  const kind = kindOf(measurementType)
  const history = useQuery({
    queryKey: [...progressionKey(exerciseId), 'history', excludeSessionId],
    queryFn: () => fetchExerciseHistory(exerciseId, excludeSessionId, HISTORY_SESSIONS, 0),
    enabled: exerciseId !== '',
  })
  const setting = useQuery({
    queryKey: [...progressionKey(exerciseId), 'setting'],
    queryFn: () => fetchProgressionSetting(exerciseId),
    enabled: exerciseId !== '',
  })
  const exercise = useExercise(exerciseId)

  if (history.isPending || setting.isPending) {
    return { isPending: true, isError: false, kind, setting: null, suggestion: null }
  }
  if (history.isError || setting.isError || !history.data) {
    return { isPending: false, isError: true, kind, setting: null, suggestion: null }
  }
  const sessions: SessionData[] = history.data.entries.map((entry) => ({
    date: entry.session_date,
    sets: entry.sets,
  }))
  const own = setting.data ?? null
  const suggestion = suggestNext({
    kind,
    sessions,
    today,
    setting: own ?? undefined,
    lowerBody: isLowerBody(exercise.data?.primary_muscles ?? []),
    customIncrement: own !== null,
  })
  return { isPending: false, isError: false, kind, setting: own, suggestion }
}
