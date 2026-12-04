// Spec 026 (FR-006 y FR-007): recalcular un ítem estimado por IA a partir de la estimación que se confirmó, de forma
// proporcional y determinista. La IA no interviene: es una multiplicación de valores que ya están guardados.

/** La estimación tal como se confirmó: solo lo que tenía (un valor ausente no figura, no es cero). */
export interface OriginalEstimate {
  name: string
  quantity_text?: string
  energy_kcal?: number
  protein_g?: number
  carbs_g?: number
  sugars_g?: number
  fat_g?: number
  saturated_fat_g?: number
  fiber_g?: number
  sodium_mg?: number
}

export type ScaledValues = Record<
  | 'energy_kcal'
  | 'protein_g'
  | 'carbs_g'
  | 'sugars_g'
  | 'fat_g'
  | 'saturated_fat_g'
  | 'fiber_g'
  | 'sodium_mg',
  number | null
>

export const MIN_FACTOR = 0.1
export const MAX_FACTOR = 10

/** Decimales que se conservan de cada valor: calorías y sodio enteros, el resto con un decimal. */
const DECIMALS: Record<keyof ScaledValues, number> = {
  energy_kcal: 0,
  protein_g: 1,
  carbs_g: 1,
  sugars_g: 1,
  fat_g: 1,
  saturated_fat_g: 1,
  fiber_g: 1,
  sodium_mg: 0,
}

const round = (value: number, decimals: number) => {
  const m = 10 ** decimals
  return Math.round(value * m) / m
}

/** Lo escrito como multiplicador ('1,5', '2', '0.5') a número; vacío → `null`; inválido o fuera de rango → `NaN`. */
export function parseFactor(text: string): number | null {
  const clean = text.trim()
  if (clean === '') return null
  if (!/^\d+([.,]\d+)?$/.test(clean)) return Number.NaN
  const value = Number(clean.replace(',', '.'))
  return value >= MIN_FACTOR && value <= MAX_FACTOR ? value : Number.NaN
}

/** Cada valor de la estimación por el multiplicador. Lo que la estimación no tenía sigue sin dato. */
export function scaleEstimate(original: OriginalEstimate, factor: number): ScaledValues {
  const scale = (key: keyof ScaledValues): number | null => {
    const value = original[key]
    return typeof value === 'number' ? round(value * factor, DECIMALS[key]) : null
  }
  return {
    energy_kcal: scale('energy_kcal'),
    protein_g: scale('protein_g'),
    carbs_g: scale('carbs_g'),
    sugars_g: scale('sugars_g'),
    fat_g: scale('fat_g'),
    saturated_fat_g: scale('saturated_fat_g'),
    fiber_g: scale('fiber_g'),
    sodium_mg: scale('sodium_mg'),
  }
}

const decimal = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 })

/** La cantidad que se muestra tras escalar: «1,5 × (2 unidades)»; con 1 vuelve a la cantidad original. */
export function scaledQuantityText(original: OriginalEstimate, factor: number): string | null {
  if (factor === 1) return original.quantity_text ?? null
  return original.quantity_text
    ? `${decimal.format(factor)} × (${original.quantity_text})`
    : `${decimal.format(factor)} × la estimación`
}
