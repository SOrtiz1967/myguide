// Spec 032: 1RM estimado. Epley: peso × (1 + repeticiones / 30). Es una estimación, nunca una medición: solo con 1 a
// 10 repeticiones (más confiable hasta 6), con su margen de incertidumbre. El error típico del 1RM medido ronda el 4 %
// (Grgic 2020, fiabilidad test-retest), así que un margen menor sería falsa precisión. Ver
// `Documentacion/investigacion/valores-definidos-028-038.md`.

export const MAX_E1RM_REPS = 10

/** Con 6 repeticiones o menos la estimación es más confiable. */
export const RELIABLE_E1RM_REPS = 6

/** Epley; `null` si no hay peso o las repeticiones quedan fuera de 1 a 10. */
export function epley(weightKg: number, reps: number): number | null {
  if (!(weightKg > 0) || !Number.isInteger(reps) || reps < 1 || reps > MAX_E1RM_REPS) return null
  return weightKg * (1 + reps / 30)
}

/** Margen mostrado junto a la estimación, como fracción: ±5 % con 1 a 5 repeticiones, ±8 % con 6 a 10. */
export function e1rmMargin(reps: number): number {
  return reps <= 5 ? 0.05 : 0.08
}

/** Redondeo a 0,5 kg: sin decimales falsos. */
export const roundToHalf = (kg: number): number => Math.round(kg * 2) / 2

/** El peso muerto suele subestimarse con estas fórmulas: se avisa aparte. */
export const isDeadlift = (name: string | null | undefined): boolean =>
  /peso\s*muerto|deadlift/i.test(name ?? '')

/** Mejora a partir de la cual un 1RM estimado es un progreso significativo en una sola sesión (producto). */
export const SIGNIFICANT_E1RM_GAIN = 0.08

/** ¿La mejora sobre el 1RM estimado anterior supera el ruido de la medición? */
export const isSignificantGain = (previous: number, current: number): boolean =>
  previous > 0 && (current - previous) / previous >= SIGNIFICANT_E1RM_GAIN
