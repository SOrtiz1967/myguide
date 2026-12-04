import type { PlanInput, PlanResult } from './calorie'

// Necesidades de macros (spec 027). Puro y determinista, sin IA: la misma entrada da siempre el mismo resultado.
// Son rangos de referencia, no metas exactas (Principio V). Fuentes y verificación en `specs/027-*/research.md`.

export type MacroNote = 'energyPriority' | 'lowBmi' | 'floor' | 'older'

export interface MacroRange {
  minG: number
  maxG: number
}

export interface MacroTargets {
  /** Rango de proteína en g/kg usado y en gramos; `extendedMaxG` es la opción de ir más arriba (más de 2,2 g/kg). */
  protein: MacroRange & { minPerKg: number; maxPerKg: number; extendedMaxG: number | null }
  fat: MacroRange & { minPerKg: number; maxPerKg: number }
  /** El resto de la energía una vez descontadas proteína y grasas, calculado en los extremos de los otros dos rangos. */
  carbs: MacroRange
  /** Energía de referencia usada para repartir (el objetivo de la spec 015). */
  energyKcal: number
  /** `false` si hubo que priorizar la energía porque los rangos de proteína y grasas no entraban en ella. */
  fits: boolean
  notes: MacroNote[]
}

/** kcal por gramo (Atwater). */
export const KCAL_PER_G = { protein: 4, fat: 9, carbs: 4 } as const

/** Proteína: g/kg por objetivo. El tope habitual es 2,2 g/kg; más solo como opción en déficit con entrenamiento. */
const PROTEIN_PER_KG = {
  muscle_gain: { min: 1.6, max: 2.2 },
  fat_loss: { min: 1.8, max: 2.2 },
  recomposition: { min: 1.8, max: 2.2 },
} as const
const PROTEIN_EXTENDED_PER_KG = 2.4
/** Grasas: 0,6 a 1,0 g/kg, entre el 20 % y el 35 % de la energía (rango de referencia para adultos). */
const FAT_PER_KG = { min: 0.6, max: 1.0 }
const FAT_ENERGY_SHARE = { min: 0.2, max: 0.35 }
const ADULT_AGE = 18
const OLDER_AGE = 65

const round5 = (value: number) => Math.round(value / 5) * 5

/**
 * Los rangos de macros que acompañan al objetivo calórico. Devuelve `null` para menores de 18 años: no se
 * propone nada (spec 027, FR-008). La energía es la de la spec 015 y no cambia.
 */
export function macroTargets(input: PlanInput, plan: PlanResult): MacroTargets | null {
  if (input.ageYears < ADULT_AGE) return null
  const weight = input.weightKg
  const energy = plan.target
  const notes: MacroNote[] = []
  let fits = true

  const perKg = PROTEIN_PER_KG[input.goal]
  const protein = {
    minPerKg: perKg.min,
    maxPerKg: perKg.max,
    minG: round5(perKg.min * weight),
    maxG: round5(perKg.max * weight),
    extendedMaxG: input.goal === 'muscle_gain' ? null : round5(PROTEIN_EXTENDED_PER_KG * weight),
  }

  // Grasas: el rango por kilo, acotado por la parte de la energía que pueden ocupar.
  let fatMin = Math.max(FAT_PER_KG.min * weight, (FAT_ENERGY_SHARE.min * energy) / KCAL_PER_G.fat)
  let fatMax = Math.min(FAT_PER_KG.max * weight, (FAT_ENERGY_SHARE.max * energy) / KCAL_PER_G.fat)
  if (fatMin > fatMax) {
    // Con poca energía el piso del 20 % supera el tope por kilo: se prioriza la energía y se informa.
    fatMax = fatMin
  }
  fatMin = round5(fatMin)
  fatMax = Math.max(fatMin, round5(fatMax))

  // Carbohidratos: el resto, en los extremos. Con el mínimo de proteína y grasas queda el máximo, y al revés.
  let carbsMin =
    (energy - KCAL_PER_G.protein * protein.maxG - KCAL_PER_G.fat * fatMax) / KCAL_PER_G.carbs
  const carbsMax =
    (energy - KCAL_PER_G.protein * protein.minG - KCAL_PER_G.fat * fatMin) / KCAL_PER_G.carbs
  if (carbsMin < 0) {
    carbsMin = 0
    fits = false
    notes.push('energyPriority')
  }
  const carbs = {
    minG: Math.max(0, round5(carbsMin)),
    maxG: Math.max(0, round5(Math.max(carbsMax, carbsMin))),
  }
  if (carbsMax < 0) fits = false

  for (const note of plan.notes)
    if (note === 'floor' || note === 'lowBmi' || note === 'older') notes.push(note)
  if (input.ageYears > OLDER_AGE && !notes.includes('older')) notes.push('older')

  return {
    protein,
    fat: { minG: fatMin, maxG: fatMax, minPerKg: FAT_PER_KG.min, maxPerKg: FAT_PER_KG.max },
    carbs,
    energyKcal: energy,
    fits,
    notes,
  }
}

/** Las kcal que suman unos gramos de cada macro: para comprobar la coherencia con la energía. */
export const kcalOf = (proteinG: number, fatG: number, carbsG: number) =>
  KCAL_PER_G.protein * proteinG + KCAL_PER_G.fat * fatG + KCAL_PER_G.carbs * carbsG
