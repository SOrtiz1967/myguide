import { useQuery } from '@tanstack/react-query'
import { fetchEffortScale } from '../athlete/api'
import type { EffortScale } from '../athlete/athlete'
import { athleteKey } from '../athlete/useAthlete'

/** La escala de esfuerzo que la persona prefiere (spec 029). Solo cambia cómo se muestra, nunca lo guardado. */
export function useEffortScale(): EffortScale {
  const query = useQuery({
    queryKey: [...athleteKey, 'effort-scale'],
    queryFn: fetchEffortScale,
    staleTime: 5 * 60_000,
  })
  return query.data ?? 'rir'
}
