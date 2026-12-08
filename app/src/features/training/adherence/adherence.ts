// Spec 035: resumen de adherencia a partir de las semanas que devuelve `adherence_weeks`. Puro y determinista.
// El 80 % es una convención de diseño; el mínimo de 2 sesiones de fuerza por semana es la recomendación de la OMS 2020.

export const PERIOD_WEEKS = [4, 8, 12] as const
export const MIN_CLOSED_WEEKS = 3
export const MET_RATIO = 0.8
export const WHO_STRENGTH_SESSIONS = 2

export interface AdherenceWeek {
  week_start: string
  planned: number
  completed: number
  planned_sets: number
  completed_sets: number
  extra_sessions: number
  cancelled: number
  strength_sessions: number
  paused_days: number
  has_plan_version: boolean
}

export interface AdherenceSummary {
  closedWeeks: number
  /** `false` con menos de 3 semanas cerradas con algo que mirar. */
  enough: boolean
  planned: number
  completed: number
  /** Porcentaje (puede superar 100); `null` si no hay nada planificado. */
  percent: number | null
  plannedSets: number
  completedSets: number
  extra: number
  cancelled: number
  /** Sesiones realizadas por semana (con y sin plan). */
  frequency: number
  metWeeks: number
}

/** ¿La semana se cuenta como cumplida? */
export const isMet = (week: AdherenceWeek): boolean =>
  (week.planned > 0 && week.completed / week.planned >= MET_RATIO) ||
  week.strength_sessions >= WHO_STRENGTH_SESSIONS

/** Resume las semanas cerradas (las anteriores a la semana en curso), sin las que fueron pausa completa. */
export function summarize(weeks: readonly AdherenceWeek[], currentWeek: string): AdherenceSummary {
  const closed = weeks.filter((w) => w.week_start < currentWeek && w.paused_days < 7)
  const withSomething = closed.filter((w) => w.planned > 0 || w.completed + w.extra_sessions > 0)
  const sum = (pick: (w: AdherenceWeek) => number) =>
    closed.reduce((total, w) => total + pick(w), 0)
  const planned = sum((w) => w.planned)
  const completed = sum((w) => w.completed)
  const extra = sum((w) => w.extra_sessions)
  return {
    closedWeeks: closed.length,
    enough: withSomething.length >= MIN_CLOSED_WEEKS,
    planned,
    completed,
    percent: planned > 0 ? Math.round((completed / planned) * 1000) / 10 : null,
    plannedSets: sum((w) => w.planned_sets),
    completedSets: sum((w) => w.completed_sets),
    extra,
    cancelled: sum((w) => w.cancelled),
    frequency: closed.length > 0 ? (completed + extra) / closed.length : 0,
    metWeeks: closed.filter(isMet).length,
  }
}
