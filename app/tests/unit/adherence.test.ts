import { describe, expect, it } from 'vitest'
import {
  isMet,
  summarize,
  type AdherenceWeek,
} from '../../src/features/training/adherence/adherence'

const week = (start: string, over: Partial<AdherenceWeek> = {}): AdherenceWeek => ({
  week_start: start,
  planned: 3,
  completed: 3,
  planned_sets: 9,
  completed_sets: 9,
  extra_sessions: 0,
  cancelled: 0,
  strength_sessions: 3,
  paused_days: 0,
  has_plan_version: true,
  ...over,
})
const CURRENT = '2026-11-02'
const closed = ['2026-10-12', '2026-10-19', '2026-10-26']

describe('summarize', () => {
  it('porcentaje con un decimal sobre semanas cerradas; la en curso no entra', () => {
    const weeks = [
      week(closed[0]!),
      week(closed[1]!, { completed: 2 }),
      week(closed[2]!, { completed: 1 }),
      week(CURRENT, { completed: 0 }),
    ]
    const s = summarize(weeks, CURRENT)
    expect(s).toMatchObject({
      closedWeeks: 3,
      enough: true,
      planned: 9,
      completed: 6,
      percent: 66.7,
    })
    expect(s.frequency).toBe(2)
  })

  it('con menos de 3 semanas cerradas con algo que mirar son pocos datos', () => {
    expect(summarize([week(closed[1]!), week(closed[2]!)], CURRENT).enough).toBe(false)
    const empty = week(closed[0]!, { planned: 0, completed: 0, strength_sessions: 0 })
    expect(summarize([empty, week(closed[1]!), week(closed[2]!)], CURRENT).enough).toBe(false)
  })

  it('sin plan no hay porcentaje pero sí frecuencia', () => {
    const weeks = closed.map((s) => week(s, { planned: 0, completed: 0, extra_sessions: 2 }))
    const s = summarize(weeks, CURRENT)
    expect(s.percent).toBeNull()
    expect(s.frequency).toBe(2)
  })

  it('puede superar 100 % y las semanas de pausa completa no cuentan', () => {
    const weeks = [
      ...closed.map((s) => week(s, { completed: 4 })),
      week('2026-10-05', { paused_days: 7, planned: 0, completed: 0 }),
    ]
    const s = summarize(weeks, CURRENT)
    expect(s.closedWeeks).toBe(3)
    expect(s.percent).toBe(133.3)
  })

  it('semana cumplida: 80 % o dos sesiones de fuerza', () => {
    expect(isMet(week('x', { planned: 5, completed: 4, strength_sessions: 0 }))).toBe(true)
    expect(isMet(week('x', { planned: 5, completed: 3, strength_sessions: 0 }))).toBe(false)
    expect(isMet(week('x', { planned: 5, completed: 2, strength_sessions: 2 }))).toBe(true)
    expect(isMet(week('x', { planned: 0, completed: 0, strength_sessions: 1 }))).toBe(false)
  })
})
