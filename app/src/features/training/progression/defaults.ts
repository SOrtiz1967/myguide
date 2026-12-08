import type { MeasurementType } from '../../exercises/exerciseLists'

// Valores por defecto de la progresión (spec 030). Son convenciones de entrenamiento y decisiones de producto, no
// umbrales de un estudio: se declaran así en pantalla y la persona los puede cambiar por ejercicio.
// Fuente: Documentacion/investigacion/valores-definidos-028-038.md.

export type ProgressionKind = 'load' | 'bodyweight' | 'timed'

export const kindOf = (type: MeasurementType): ProgressionKind =>
  type === 'reps_weight' ? 'load' : type === 'reps_bodyweight' ? 'bodyweight' : 'timed'

export interface ProgressionSetting {
  repMin: number
  repMax: number
  incrementKg: number
  enabled: boolean
}

/** Músculos de tren inferior: con ellos y carga alta el incremento por defecto es mayor. */
const LOWER_BODY = new Set([
  'quadriceps',
  'hamstrings',
  'glutes',
  'calves',
  'adductors',
  'abductors',
])
export const LOWER_BODY_MIN_LOAD_KG = 60
export const DEFAULT_INCREMENT_KG = 2.5
export const LOWER_BODY_INCREMENT_KG = 5

export const isLowerBody = (primaryMuscles: readonly string[]): boolean =>
  primaryMuscles.some((muscle) => LOWER_BODY.has(muscle))

/** El criterio por defecto de un ejercicio: 8–12 con carga, 8–15 con peso corporal. */
export function defaultSetting(kind: ProgressionKind): ProgressionSetting {
  if (kind === 'load')
    return { repMin: 8, repMax: 12, incrementKg: DEFAULT_INCREMENT_KG, enabled: true }
  if (kind === 'bodyweight') return { repMin: 8, repMax: 15, incrementKg: 0, enabled: true }
  return { repMin: 1, repMax: 2, incrementKg: 0, enabled: true }
}

/** Historial mínimo: sesiones del ejercicio dentro de la ventana; con menos, «sin información suficiente». */
export const MIN_SESSIONS = 2
export const WINDOW_DAYS = 56
/** Con este esfuerzo promedio (RPE) o más no se sugiere subir el peso. */
export const EFFORT_CEILING_RPE = 9.5
/** Reducciones que se ofrecen tras dos sesiones seguidas bajo el mínimo. */
export const REDUCTION_PCT = 5
export const REDUCTION_ALT_PCT = 10
