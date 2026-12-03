import type { MacroGoal } from './useMacroGoal'

// Resolución del objetivo de macros a partir del historial de cambios (spec 027), igual que `goalOn` para la energía:
// el objetivo de un día es el del cambio guardado más recientemente entre los que ya regían ese día.

export interface MacroGoalChange {
  effective_from: string
  protein_min_g: number | null
  protein_max_g: number | null
  fat_min_g: number | null
  fat_max_g: number | null
  carbs_min_g: number | null
  carbs_max_g: number | null
  method: 'formula_015' | 'manual'
  inputs: Record<string, unknown>
  created_at: string
}

const toGoal = (change: MacroGoalChange): MacroGoal | null => {
  if (change.protein_min_g === null || change.protein_max_g === null) return null
  return {
    protein_g: { min: change.protein_min_g, max: change.protein_max_g },
    fat_g: { min: change.fat_min_g, max: change.fat_max_g },
    carbs_g: { min: change.carbs_min_g, max: change.carbs_max_g },
  }
}

/** El cambio de macros que regía en `day` (puede ser uno que quitó el objetivo), o `null` si no hubo ninguno. */
export function macroChangeOn(
  history: readonly MacroGoalChange[],
  day: string,
): MacroGoalChange | null {
  return (
    history
      .filter((change) => change.effective_from <= day)
      .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
      .at(-1) ?? null
  )
}

/** El objetivo de macros que regía en `day`, o `null` si ese día no tenía. */
export function macroGoalOn(history: readonly MacroGoalChange[], day: string): MacroGoal | null {
  const change = macroChangeOn(history, day)
  return change ? toGoal(change) : null
}
