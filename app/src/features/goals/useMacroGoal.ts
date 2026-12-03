// Spec 026 (FR-004): el objetivo de macros viene de la spec 027, no del código. Hasta que exista, no hay objetivo y
// la pantalla muestra solo lo consumido.

export type MacroKey = 'protein_g' | 'carbs_g' | 'fat_g'

/** Un valor único tiene `min` y `max` iguales; un rango, ambos distintos; un tope o un piso, solo uno. */
export interface MacroTarget {
  min: number | null
  max: number | null
}

export type MacroGoal = Partial<Record<MacroKey, MacroTarget>>

/** El objetivo de macros vigente de la persona, o `null` si no definió ninguno. */
export function useMacroGoal(): MacroGoal | null {
  return null
}
