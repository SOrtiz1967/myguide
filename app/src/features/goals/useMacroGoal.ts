import { useQuery } from '@tanstack/react-query'
import { useToday } from '../meals/useToday'
import { fetchMacroGoalHistory } from './api'
import { macroGoalOn, type MacroGoalChange } from './macroGoal'

export type MacroKey = 'protein_g' | 'carbs_g' | 'fat_g'

/** Un valor único tiene `min` y `max` iguales; un rango, ambos distintos; un tope o un piso, solo uno. */
export interface MacroTarget {
  min: number | null
  max: number | null
}

export type MacroGoal = Partial<Record<MacroKey, MacroTarget>>

export const macroGoalKey = ['goals', 'macros'] as const

/** El historial de objetivos de macros de la cuenta, del más nuevo al más viejo. */
export function useMacroGoalHistory() {
  return useQuery({ queryKey: macroGoalKey, queryFn: fetchMacroGoalHistory, staleTime: 30_000 })
}

/** El objetivo de macros que regía en `day` (hoy por defecto), o `null` si no definió ninguno (spec 027). */
export function useMacroGoal(day?: string): MacroGoal | null {
  const today = useToday()
  const history = useMacroGoalHistory().data as MacroGoalChange[] | undefined
  return history ? macroGoalOn(history, day ?? today) : null
}
