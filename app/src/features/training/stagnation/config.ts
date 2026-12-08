// Spec 033: criterio de «posible estancamiento». NO es un umbral científico: no existe una definición revisada por pares
// de plateau en N sesiones. Son criterios de producto, declarados como tales y elegidos para no reaccionar al ruido:
// el error típico del 1RM medido ronda el 4 % (Grgic 2020, fiabilidad test-retest), así que una variación menor no es
// señal. Ver `Documentacion/investigacion/valores-definidos-028-038.md`.

export type Level = 'beginner' | 'intermediate' | 'advanced'

export interface StagnationCriteria {
  /** Sesiones seguidas sin mejora clara. */
  sessions: number
  /** El tramo de esas sesiones abarca al menos tantas semanas. */
  minWeeks: number
  /** Ventana en semanas donde se buscan las sesiones. */
  windowWeeks: number
}

export const CRITERIA: Record<Level, StagnationCriteria> = {
  beginner: { sessions: 4, minWeeks: 3, windowWeeks: 12 },
  intermediate: { sessions: 5, minWeeks: 4, windowWeeks: 12 },
  advanced: { sessions: 6, minWeeks: 6, windowWeeks: 16 },
}

export const DEFAULT_LEVEL: Level = 'intermediate'

/** El «mejor anterior» es la mediana de las mejores 2 a 3 sesiones previas (la mejor sola sesga por ruido). */
export const BASELINE_TOP = 3
export const BASELINE_MIN = 2

/** Mejora clara de volumen: más que el ruido de medición (el 2 % queda por debajo). */
export const VOLUME_GAIN = 0.05
/** Mejora clara de esfuerzo: un punto de RPE menos con el mismo rendimiento. */
export const EFFORT_GAIN_RPE = 1
/** Incremento de carga por defecto (spec 030). */
export const DEFAULT_INCREMENT_KG = 2.5

/** Un aviso descartado reaparece tras tantas sesiones nuevas más sin mejora. */
export const DISMISS_SESSIONS = 3

/** Un factor observable necesita al menos este porcentaje de los días con dato en ambos períodos. */
export const FACTOR_COVERAGE = 0.7
/** Semanas anteriores contra las que se compara el tramo. */
export const FACTOR_BASELINE_WEEKS = 4
