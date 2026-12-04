// Spec 034: índice de rendimiento relativo de una sesión. Para cada ejercicio con carga, el volumen de la sesión sobre la
// mediana de las últimas 4 sesiones previas del mismo ejercicio; el índice de la sesión es la mediana de esos cocientes.
// Es una comparación de la persona consigo misma, no un puntaje: valores cercanos a 1 son «como siempre».
import type { StrengthExercise } from './api'

export const PRIOR_SESSIONS = 4
export const MIN_EXERCISES = 2

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2
}

export interface SessionPerformance {
  sessionId: string
  date: string
  /** `null` si la sesión no tiene al menos 2 ejercicios con 4 sesiones previas. */
  index: number | null
  exercisesUsed: number
}

/** Calcula el índice de cada sesión a partir de los volúmenes de todos los ejercicios con carga. */
export function performanceIndices(items: readonly StrengthExercise[]): SessionPerformance[] {
  const byExercise = new Map<string, StrengthExercise[]>()
  for (const item of items) {
    if (!(item.volume > 0)) continue
    byExercise.set(item.exerciseId, [...(byExercise.get(item.exerciseId) ?? []), item])
  }
  const ratios = new Map<string, number[]>()
  const dates = new Map<string, string>()
  for (const list of byExercise.values()) {
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date))
    sorted.forEach((item, position) => {
      dates.set(item.sessionId, item.date)
      const previous = sorted.slice(Math.max(0, position - PRIOR_SESSIONS), position)
      if (previous.length < PRIOR_SESSIONS) return
      const base = median(previous.map((p) => p.volume))
      if (base > 0)
        ratios.set(item.sessionId, [...(ratios.get(item.sessionId) ?? []), item.volume / base])
    })
  }
  return [...dates].map(([sessionId, date]) => {
    const own = ratios.get(sessionId) ?? []
    return {
      sessionId,
      date,
      index: own.length >= MIN_EXERCISES ? median(own) : null,
      exercisesUsed: own.length,
    }
  })
}
