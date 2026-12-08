// Spec 031: volumen por grupo muscular. Todo es aritmética sobre lo que devuelve la base; nada se guarda ni usa IA.
// Los valores son heurísticas de producto con respaldo parcial en la literatura (ver
// `Documentacion/investigacion/valores-definidos-028-038.md`), no prescripciones: se presentan como referencia.
import { addDaysTo } from '../../measures/weightSeries'
import { FULL_BODY, groupOf, MUSCLE_GROUPS, type MuscleGroup } from './muscleGroups'

/** Una serie indirecta cuenta la mitad que una directa (Pelland 2026, preprint). */
export const INDIRECT_WEIGHT = 0.5
/** Referencia orientativa de series ponderadas por músculo y semana; no hay techo duro. */
export const GUIDE_MIN = 10
export const GUIDE_MAX = 20
/** Por debajo de esto la semana aporta muy poco estímulo (dosis mínima efectiva de unas 4 series por semana). */
export const VERY_LOW = 4
/** Aviso suave: muchas series directas de un grupo en una sola sesión. */
export const SESSION_SOFT_LIMIT = 12
/** Cuántas semanas cerradas se promedian y cuántas hacen falta con sesiones para comparar. */
export const COMPARE_WEEKS = 4
export const COMPARE_MIN_WEEKS = 3
/** Variación (en fracción) a partir de la cual la tendencia deja de ser «similar». */
export const SIMILAR_BAND = 0.15

/** Semanas que se muestran: la actual y las anteriores (8 visibles más lo que hace falta para promediar). */
export const VOLUME_WEEKS = 12

export interface VolumeRow {
  week_start: string
  muscle: string
  direct_sets: number
  indirect_sets: number
  days: string[]
  direct_days: string[]
  session_ids: string[]
  direct_session_ids: string[]
}

export interface WeekInfo {
  week_start: string
  sessions: number
  sets_without_muscle: number
  light_sets: number
}

export interface GroupWeek {
  weekStart: string
  group: MuscleGroup
  direct: number
  indirect: number
  /** Series directas más la mitad de las indirectas. */
  weighted: number
  /** Días con series del grupo (directas o indirectas) y días con series directas. */
  days: number
  directDays: number
  /** Series directas por sesión que lo trabajó directamente; `null` si no hubo. */
  perSession: number | null
}

export interface WeekSummary {
  weekStart: string
  weekEnd: string
  /** La semana de hoy: todavía le faltan días. */
  inProgress: boolean
  sessions: number
  setsWithoutMuscle: number
  lightSets: number
  /** Una entrada por grupo, siempre; con 0 series si hubo sesiones y no lo trabajaron. */
  groups: GroupWeek[]
}

const union = (lists: string[][]) => new Set(lists.flat())

/** Une los músculos de cada fila en grupos y completa los grupos sin series con cero. */
export function summarizeWeeks(
  rows: readonly VolumeRow[],
  weeks: readonly WeekInfo[],
  today: string,
  count: number = VOLUME_WEEKS,
): WeekSummary[] {
  const currentWeek = weekStartOf(today)
  return Array.from({ length: count }, (_, index) =>
    addDaysTo(currentWeek, -7 * (count - 1 - index)),
  )
    .map(
      (start) =>
        weeks.find((week) => week.week_start === start) ?? {
          week_start: start,
          sessions: 0,
          sets_without_muscle: 0,
          light_sets: 0,
        },
    )
    .map((week) => {
      const inWeek = rows.filter((row) => row.week_start === week.week_start)
      const groups = MUSCLE_GROUPS.map((group): GroupWeek => {
        const members = inWeek.filter((row) => groupOf(row.muscle) === group)
        const direct = members.reduce((sum, row) => sum + row.direct_sets, 0)
        const indirect = members.reduce((sum, row) => sum + row.indirect_sets, 0)
        const directSessions = union(members.map((row) => row.direct_session_ids)).size
        return {
          weekStart: week.week_start,
          group,
          direct,
          indirect,
          weighted: direct + INDIRECT_WEIGHT * indirect,
          days: union(members.map((row) => row.days)).size,
          directDays: union(members.map((row) => row.direct_days)).size,
          perSession: directSessions === 0 ? null : direct / directSessions,
        }
      })
      return {
        weekStart: week.week_start,
        weekEnd: addDaysTo(week.week_start, 6),
        inProgress: week.week_start === currentWeek,
        sessions: week.sessions,
        setsWithoutMuscle: week.sets_without_muscle,
        lightSets: week.light_sets,
        groups,
      }
    })
}

/** Series de `full_body` de una semana (se informan aparte, sin sumar a ningún grupo). */
export function fullBodySets(rows: readonly VolumeRow[], weekStart: string): number {
  return rows
    .filter((row) => row.week_start === weekStart && row.muscle === FULL_BODY)
    .reduce((sum, row) => sum + row.direct_sets, 0)
}

function weekStartOf(date: string): string {
  const sinceMonday = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7
  return addDaysTo(date, -sinceMonday)
}

export type VolumeBand = 'none' | 'veryLow' | 'low' | 'guide' | 'high'

/** Dónde queda una semana respecto de la referencia. `none` es 0 series con sesiones esa semana. */
export function bandOf(weighted: number): VolumeBand {
  if (weighted === 0) return 'none'
  if (weighted < VERY_LOW) return 'veryLow'
  if (weighted < GUIDE_MIN) return 'low'
  if (weighted <= GUIDE_MAX) return 'guide'
  return 'high'
}

export type Trend = 'up' | 'down' | 'similar'

export interface Comparison {
  status: 'ok' | 'insufficient'
  /** Semanas cerradas con sesiones que entraron en el promedio. */
  weeksUsed: number
  /** Promedio de series ponderadas de esas semanas, por grupo. */
  average: Partial<Record<MuscleGroup, number>>
}

/**
 * Compara una semana con el promedio de hasta 4 semanas cerradas anteriores. Solo cuentan las semanas con sesiones;
 * con menos de 3 no hay información suficiente. La semana en curso nunca entra en el promedio.
 */
export function compareWith(weeks: readonly WeekSummary[], weekStart: string): Comparison {
  const previous = weeks
    .filter((week) => week.weekStart < weekStart && !week.inProgress && week.sessions > 0)
    .slice(-COMPARE_WEEKS)
  if (previous.length < COMPARE_MIN_WEEKS)
    return { status: 'insufficient', weeksUsed: previous.length, average: {} }
  const average: Partial<Record<MuscleGroup, number>> = {}
  for (const group of MUSCLE_GROUPS) {
    const total = previous.reduce(
      (sum, week) => sum + (week.groups.find((g) => g.group === group)?.weighted ?? 0),
      0,
    )
    average[group] = total / previous.length
  }
  return { status: 'ok', weeksUsed: previous.length, average }
}

/** Variación contra el promedio; `null` si el promedio es 0 (no hay base para un porcentaje). */
export function trendOf(current: number, average: number): { trend: Trend; change: number | null } {
  if (average === 0) return { trend: current === 0 ? 'similar' : 'up', change: null }
  const change = (current - average) / average
  if (Math.abs(change) <= SIMILAR_BAND) return { trend: 'similar', change }
  return { trend: change > 0 ? 'up' : 'down', change }
}

/** ¿Muchas series directas del grupo en una sola sesión? Aviso suave, nunca un límite. */
export const exceedsSessionLimit = (perSession: number | null): boolean =>
  perSession !== null && perSession > SESSION_SOFT_LIMIT
