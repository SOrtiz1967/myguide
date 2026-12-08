import { useQueries, useQuery } from '@tanstack/react-query'
import { fetchRecords } from './api'

export const recordsKey = (exerciseId: string) => ['training', 'records', exerciseId] as const

/** Los récords de un ejercicio. Se derivan del historial: nada se guarda ni se duplica. */
export function useRecords(exerciseId: string) {
  return useQuery({
    queryKey: recordsKey(exerciseId),
    queryFn: () => fetchRecords(exerciseId),
    enabled: exerciseId !== '',
  })
}

/** Los récords de varios ejercicios a la vez (los de una sesión). */
export function useRecordsOf(exerciseIds: readonly string[]) {
  return useQueries({
    queries: exerciseIds.map((id) => ({
      queryKey: recordsKey(id),
      queryFn: () => fetchRecords(id),
      // Una sesión recién guardada cambia los récords: no se reutiliza lo viejo.
      staleTime: 0,
    })),
  })
}
