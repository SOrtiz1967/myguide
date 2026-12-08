// Spec 034: patrones entre el contexto de una sesión y su rendimiento relativo. Son relaciones observadas con período y
// cantidad de datos, nunca causas. Los mínimos son criterios de producto (no hay un estándar publicado): hacen falta
// 8 sesiones con índice y 3 en cada grupo, y la diferencia de medianas debe superar el ruido del rendimiento (10 %; 6 %
// con 8 sesiones por grupo). Ver `Documentacion/investigacion/valores-definidos-028-038.md`.
export const MIN_SESSIONS = 8
export const MIN_PER_GROUP = 3
export const MIN_DIFF = 0.1
export const MIN_DIFF_LARGE = 0.06
export const LARGE_GROUP = 8
/** Sueño bajo: menos de 6 horas. */
export const LOW_SLEEP_MINUTES = 360
/** Fatiga declarada alta. */
export const HIGH_FATIGUE = 4

export type PatternFactor = 'short_sleep' | 'high_fatigue'

export interface PatternSession {
  date: string
  index: number | null
  /** Minutos dormidos registrados (spec 007); `null` si falta. */
  sleepMinutes: number | null
  /** Fatiga declarada en el chequeo previo (1 a 5); `null` si falta. */
  fatigue: number | null
}

export interface Pattern {
  factor: PatternFactor
  /** Sesiones con índice y con el dato del factor. */
  sessions: number
  withFactor: number
  withoutFactor: number
  medianWith: number
  medianWithout: number
  /** Diferencia relativa de medianas: negativa si con el factor fue menor. */
  difference: number
  from: string
  to: string
}

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2
}

function evaluate(
  factor: PatternFactor,
  rows: Array<{ date: string; index: number; flag: boolean }>,
): Pattern | null {
  if (rows.length < MIN_SESSIONS) return null
  const withF = rows.filter((r) => r.flag)
  const withoutF = rows.filter((r) => !r.flag)
  if (withF.length < MIN_PER_GROUP || withoutF.length < MIN_PER_GROUP) return null
  const medianWith = median(withF.map((r) => r.index))
  const medianWithout = median(withoutF.map((r) => r.index))
  if (medianWithout <= 0) return null
  const difference = (medianWith - medianWithout) / medianWithout
  const threshold =
    withF.length >= LARGE_GROUP && withoutF.length >= LARGE_GROUP ? MIN_DIFF_LARGE : MIN_DIFF
  if (Math.abs(difference) < threshold) return null
  const dates = rows.map((r) => r.date).sort()
  return {
    factor,
    sessions: rows.length,
    withFactor: withF.length,
    withoutFactor: withoutF.length,
    medianWith,
    medianWithout,
    difference,
    from: dates[0]!,
    to: dates.at(-1)!,
  }
}

export function findPatterns(sessions: readonly PatternSession[]): Pattern[] {
  const found: Pattern[] = []
  const sleep = sessions.flatMap((s) =>
    s.index !== null && s.sleepMinutes !== null
      ? [{ date: s.date, index: s.index, flag: s.sleepMinutes < LOW_SLEEP_MINUTES }]
      : [],
  )
  const fatigue = sessions.flatMap((s) =>
    s.index !== null && s.fatigue !== null
      ? [{ date: s.date, index: s.index, flag: s.fatigue >= HIGH_FATIGUE }]
      : [],
  )
  for (const pattern of [evaluate('short_sleep', sleep), evaluate('high_fatigue', fatigue)]) {
    if (pattern) found.push(pattern)
  }
  return found
}
