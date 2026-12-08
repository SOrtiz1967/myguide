// Spec 036: analizador de rutina. Puro y determinista. Reutiliza la regla de volumen de la spec 031. Los supuestos de
// duración y los umbrales de las observaciones son criterios de producto.
import { groupOf, MUSCLE_GROUPS, type MuscleGroup } from '../volume/muscleGroups'
import { INDIRECT_WEIGHT } from '../volume/volume'

export interface AnalyzedExercise {
  name: string
  sets: number
  primary: string[]
  secondary: string[]
}

export interface GroupSets {
  group: MuscleGroup
  direct: number
  indirect: number
  weighted: number
  /** Días de la semana (1 a 7) con series directas; vacío en el análisis de una sola rutina. */
  days: number[]
}

export const SET_SECONDS = 40
export const REST_COMPOUND = 120
export const REST_ISOLATION = 75
export const WARMUP_SECONDS = 300
export const DURATION_RANGE = 0.2
export const PRIORITY_MIN_SETS = 10
const BIG: MuscleGroup[] = ['chest', 'back', 'quadriceps', 'hamstrings', 'glutes']
const BALANCE: MuscleGroup[] = ['chest', 'back', 'quadriceps', 'hamstrings']

export function groupSets(
  sessions: ReadonlyArray<{ weekday: number | null; exercises: AnalyzedExercise[] }>,
): GroupSets[] {
  const totals = new Map<MuscleGroup, { direct: number; indirect: number; days: Set<number> }>()
  const entry = (group: MuscleGroup) => {
    const current = totals.get(group) ?? { direct: 0, indirect: 0, days: new Set<number>() }
    totals.set(group, current)
    return current
  }
  for (const { weekday, exercises } of sessions) {
    for (const exercise of exercises) {
      // Un grupo cuenta una vez por serie aunque el ejercicio liste dos músculos del mismo grupo.
      const direct = new Set(
        exercise.primary.map(groupOf).filter((g): g is MuscleGroup => g !== null),
      )
      const indirect = new Set(
        exercise.secondary
          .map(groupOf)
          .filter((g): g is MuscleGroup => g !== null && !direct.has(g)),
      )
      for (const group of direct) {
        entry(group).direct += exercise.sets
        if (weekday !== null) entry(group).days.add(weekday)
      }
      for (const group of indirect) entry(group).indirect += exercise.sets
    }
  }
  return MUSCLE_GROUPS.flatMap((group) => {
    const t = totals.get(group)
    return t
      ? [
          {
            group,
            direct: t.direct,
            indirect: t.indirect,
            weighted: t.direct + INDIRECT_WEIGHT * t.indirect,
            days: [...t.days].sort(),
          },
        ]
      : []
  })
}

/** Minutos estimados de una rutina, como rango. */
export function duration(exercises: readonly AnalyzedExercise[]): { min: number; max: number } {
  const seconds = exercises.reduce(
    (sum, e) =>
      sum +
      e.sets *
        (SET_SECONDS +
          (e.primary.length + e.secondary.length > 1 ? REST_COMPOUND : REST_ISOLATION)),
    WARMUP_SECONDS,
  )
  return {
    min: Math.round((seconds * (1 - DURATION_RANGE)) / 60),
    max: Math.round((seconds * (1 + DURATION_RANGE)) / 60),
  }
}

export type Observation =
  | { key: string; type: 'uneven'; more: GroupSets; less: GroupSets }
  | { key: string; type: 'priority'; group: MuscleGroup; weighted: number }
  | { key: string; type: 'consecutive'; group: MuscleGroup; days: [number, number] }
  | { key: string; type: 'tooLong'; minutes: number; available: number }
  | { key: string; type: 'repeated'; name: string }

export function routineObservations(
  exercises: readonly AnalyzedExercise[],
  availableMinutes: number | null,
): Observation[] {
  const found: Observation[] = []
  const seen = new Set<string>()
  const repeated = new Set<string>()
  for (const e of exercises) {
    if (seen.has(e.name)) repeated.add(e.name)
    seen.add(e.name)
  }
  for (const name of repeated) found.push({ key: `repeated:${name}`, type: 'repeated', name })
  const estimate = duration(exercises)
  if (availableMinutes !== null && exercises.length > 0 && estimate.min > availableMinutes) {
    found.push({
      key: 'tooLong',
      type: 'tooLong',
      minutes: estimate.min,
      available: availableMinutes,
    })
  }
  return found
}

export function weekObservations(
  groups: readonly GroupSets[],
  priorityMuscles: readonly string[],
): Observation[] {
  const found: Observation[] = []
  const balance = groups
    .filter((g) => BALANCE.includes(g.group))
    .sort((a, b) => b.weighted - a.weighted)
  const more = balance[0]
  const less = balance.at(-1)
  if (more && less && more !== less && less.weighted > 0 && more.weighted > 2 * less.weighted) {
    found.push({ key: 'uneven', type: 'uneven', more, less })
  }
  const wanted = new Set(priorityMuscles.map(groupOf).filter((g): g is MuscleGroup => g !== null))
  for (const group of wanted) {
    const weighted = groups.find((g) => g.group === group)?.weighted ?? 0
    if (weighted < PRIORITY_MIN_SETS)
      found.push({ key: `priority:${group}`, type: 'priority', group, weighted })
  }
  for (const g of groups) {
    if (!BIG.includes(g.group)) continue
    const day = g.days.find((d) => g.days.includes((d % 7) + 1))
    if (day !== undefined)
      found.push({
        key: `consecutive:${g.group}`,
        type: 'consecutive',
        group: g.group,
        days: [day, (day % 7) + 1],
      })
  }
  return found
}
