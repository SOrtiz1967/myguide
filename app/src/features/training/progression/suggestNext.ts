import {
  DEFAULT_INCREMENT_KG,
  EFFORT_CEILING_RPE,
  LOWER_BODY_INCREMENT_KG,
  LOWER_BODY_MIN_LOAD_KG,
  MIN_SESSIONS,
  REDUCTION_ALT_PCT,
  REDUCTION_PCT,
  WINDOW_DAYS,
  defaultSetting,
  type ProgressionKind,
  type ProgressionSetting,
} from './defaults'

// Sugerencia de la próxima sesión de un ejercicio (spec 030). Puro y determinista, sin IA. Es una sugerencia: no se
// guarda, no reescribe el plan y la persona decide. Las reglas son convenciones de entrenamiento (doble progresión).

export interface SessionSet {
  reps?: number
  weight_kg?: number
  duration_s?: number
  distance_km?: number
  effort_rpe?: number
}

export interface SessionData {
  /** AAAA-MM-DD. */
  date: string
  sets: SessionSet[]
}

export type SuggestionStatus =
  | 'insufficient'
  | 'maintain'
  | 'raise_weight'
  | 'range_top'
  | 'reduce_option'
  | 'beat_previous'
  | 'off'

/** Qué regla se aplicó: la interfaz la traduce a un texto neutral. */
export type SuggestionReason =
  | 'too_few_sessions'
  | 'raise'
  | 'effort_high'
  | 'more_reps'
  | 'below_min_once'
  | 'below_min_twice'
  | 'range_top_bodyweight'
  | 'beat_previous'
  | 'disabled'

export interface Suggestion {
  status: SuggestionStatus
  reason: SuggestionReason
  /** Peso sugerido (kg) o `null` si no aplica. */
  weightKg: number | null
  /** Segunda opción de peso (la reducción mayor), solo en `reduce_option`. */
  altWeightKg: number | null
  /** Repeticiones objetivo (en el rango) o `null`. */
  targetReps: number | null
  repRange: { min: number; max: number } | null
  /** Para duración o distancia: el valor a superar. */
  beat: { duration_s?: number; distance_km?: number } | null
  /** Las sesiones usadas, de la más reciente a la más vieja. */
  used: SessionData[]
  /** `true` si el esfuerzo por serie participó de la decisión. */
  usedEffort: boolean
}

const round25 = (value: number) => Math.round(value * 4) / 4

/** Sesiones del ejercicio dentro de la ventana de 8 semanas, de la más reciente a la más vieja. */
export function recentSessions(sessions: readonly SessionData[], today: string): SessionData[] {
  const from = new Date(`${today}T00:00:00Z`).getTime() - WINDOW_DAYS * 86_400_000
  return sessions
    .filter((s) => new Date(`${s.date}T00:00:00Z`).getTime() >= from && s.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date))
}

const worked = (sets: SessionSet[]) =>
  sets.filter((s) => typeof s.reps === 'number' && typeof s.weight_kg === 'number')

/** El peso principal de una sesión: el más usado; si empatan, el más pesado. */
export function mainWeight(sets: SessionSet[]): number | null {
  const counts = new Map<number, number>()
  for (const set of worked(sets)) counts.set(set.weight_kg!, (counts.get(set.weight_kg!) ?? 0) + 1)
  let best: number | null = null
  for (const [weight, count] of counts) {
    if (
      best === null ||
      count > counts.get(best)! ||
      (count === counts.get(best)! && weight > best)
    ) {
      best = weight
    }
  }
  return best
}

const setsAt = (sets: SessionSet[], weight: number) =>
  worked(sets).filter((s) => s.weight_kg === weight)

/** Esfuerzo (RPE) promedio de las series con dato; `null` si ninguna lo tiene. */
export function averageEffort(sets: SessionSet[]): number | null {
  const values = sets.map((s) => s.effort_rpe).filter((v): v is number => typeof v === 'number')
  return values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length
}

export interface SuggestInput {
  kind: ProgressionKind
  sessions: readonly SessionData[]
  today: string
  setting?: ProgressionSetting
  /** El ejercicio trabaja principalmente tren inferior (para el incremento por defecto con carga alta). */
  lowerBody?: boolean
  /** `true` si la persona definió el incremento (entonces no se usa el de tren inferior). */
  customIncrement?: boolean
}

const base = (
  reason: SuggestionReason,
  status: SuggestionStatus,
  used: SessionData[],
): Suggestion => ({
  status,
  reason,
  weightKg: null,
  altWeightKg: null,
  targetReps: null,
  repRange: null,
  beat: null,
  used,
  usedEffort: false,
})

export function suggestNext(input: SuggestInput): Suggestion {
  const setting = input.setting ?? defaultSetting(input.kind)
  const used = recentSessions(input.sessions, input.today)
  if (!setting.enabled) return base('disabled', 'off', [])
  if (used.length < MIN_SESSIONS) return base('too_few_sessions', 'insufficient', used)

  const [last, previous] = used as [SessionData, SessionData, ...SessionData[]]
  const range = { min: setting.repMin, max: setting.repMax }

  if (input.kind === 'timed') {
    const best = (s: SessionData) => ({
      duration_s: Math.max(0, ...s.sets.map((x) => x.duration_s ?? 0)) || undefined,
      distance_km: Math.max(0, ...s.sets.map((x) => x.distance_km ?? 0)) || undefined,
    })
    return { ...base('beat_previous', 'beat_previous', [last, previous]), beat: best(last) }
  }

  const weight = mainWeight(last.sets)
  const prevWeight = mainWeight(previous.sets)
  if (input.kind === 'load' && (weight === null || prevWeight === null)) {
    return base('too_few_sessions', 'insufficient', [last, previous])
  }

  // Series de la sesión a su peso principal (con peso corporal, todas las que tienen repeticiones).
  const lastSets =
    input.kind === 'load'
      ? setsAt(last.sets, weight!)
      : last.sets.filter((s) => typeof s.reps === 'number')
  const prevSets =
    input.kind === 'load'
      ? setsAt(previous.sets, prevWeight!)
      : previous.sets.filter((s) => typeof s.reps === 'number')
  if (lastSets.length === 0 || prevSets.length === 0) {
    return base('too_few_sessions', 'insufficient', [last, previous])
  }

  const reps = (sets: SessionSet[]) => sets.map((s) => s.reps!)
  const lastMax = Math.max(...reps(lastSets))
  const effort = averageEffort(last.sets)
  const usedEffort = effort !== null
  const result = (
    partial: Partial<Suggestion> & Pick<Suggestion, 'status' | 'reason'>,
  ): Suggestion => ({
    ...base(partial.reason, partial.status, [last, previous]),
    repRange: range,
    usedEffort,
    ...partial,
  })

  const sameWeight = input.kind !== 'load' || weight === prevWeight
  const topped = (sets: SessionSet[]) => reps(sets).every((r) => r >= range.max)
  const belowMin = (sets: SessionSet[]) => reps(sets).every((r) => r < range.min)

  // Dos sesiones seguidas por debajo del mínimo: se ofrece una reducción (nunca por una sola).
  if (input.kind === 'load' && belowMin(lastSets) && belowMin(prevSets)) {
    return result({
      status: 'reduce_option',
      reason: 'below_min_twice',
      weightKg: round25(weight! * (1 - REDUCTION_PCT / 100)),
      altWeightKg: round25(weight! * (1 - REDUCTION_ALT_PCT / 100)),
      targetReps: range.min,
    })
  }
  if (belowMin(lastSets)) {
    return result({
      status: 'maintain',
      reason: 'below_min_once',
      weightKg: input.kind === 'load' ? weight : null,
      targetReps: range.min,
    })
  }

  if (sameWeight && topped(lastSets) && topped(prevSets)) {
    if (effort !== null && effort >= EFFORT_CEILING_RPE) {
      return result({
        status: 'maintain',
        reason: 'effort_high',
        weightKg: input.kind === 'load' ? weight : null,
        targetReps: range.max,
      })
    }
    if (input.kind === 'bodyweight' || setting.incrementKg === 0) {
      return result({
        status: 'range_top',
        reason: 'range_top_bodyweight',
        weightKg: null,
        targetReps: range.max,
      })
    }
    const increment =
      !input.customIncrement && input.lowerBody && weight! >= LOWER_BODY_MIN_LOAD_KG
        ? Math.max(setting.incrementKg, LOWER_BODY_INCREMENT_KG)
        : setting.incrementKg || DEFAULT_INCREMENT_KG
    return result({
      status: 'raise_weight',
      reason: 'raise',
      weightKg: round25(weight! + increment),
      targetReps: range.min,
    })
  }

  return result({
    status: 'maintain',
    reason: 'more_reps',
    weightKg: input.kind === 'load' ? weight : null,
    targetReps: Math.min(range.max, lastMax + 1),
  })
}
