import { describe, expect, it } from 'vitest'
import { es } from '../../src/copy/es'
import {
  confidenceOf,
  recommend,
  visible,
  type RuleInput,
} from '../../src/features/recommendations/rules'

const empty: RuleInput = {
  exercises: [],
  lowVolume: [],
  adherence: null,
  signal: null,
  protein: null,
}

describe('recomendaciones', () => {
  it('sin datos no recomienda nada', () => {
    expect(recommend(empty)).toEqual([])
  })

  it('confianza por semanas y registros', () => {
    expect(confidenceOf(4, 10)).toBe('high')
    expect(confidenceOf(2, 6)).toBe('medium')
    expect(confidenceOf(1, 20)).toBe('low')
  })

  it('proteína: solo con 5 días y por debajo del rango; nunca por exceso', () => {
    const run = (protein: RuleInput['protein']) => recommend({ ...empty, protein })
    expect(run({ average: 80, min: 120, days: 7 })).toHaveLength(1)
    expect(run({ average: 80, min: 120, days: 4 })).toHaveLength(0)
    expect(run({ average: 200, min: 120, days: 14 })).toHaveLength(0)
  })

  it('adherencia: solo bajo 80 %', () => {
    expect(
      recommend({ ...empty, adherence: { percent: 90, weeks: 4, sessions: 12 } }),
    ).toHaveLength(0)
    expect(
      recommend({ ...empty, adherence: { percent: 50, weeks: 4, sessions: 12 } }),
    ).toHaveLength(1)
  })

  it('máximo 2 por área y 5 en total, sin áreas ocultas ni ignoradas', () => {
    const exercises = ['A', 'B', 'C', 'D'].map((name) => ({
      name,
      status: 'stagnant' as const,
      sessions: 5,
      totalSessions: 12,
    }))
    const lowVolume = ['pecho', 'espalda', 'hombros'].map((group) => ({
      group,
      weighted: 2,
      weeksWithSessions: 4,
    }))
    const all = recommend({
      ...empty,
      exercises,
      lowVolume,
      protein: { average: 50, min: 100, days: 10 },
      signal: { checks: 5, days: 15 },
    })
    const shown = visible(all, [], [])
    expect(shown.length).toBe(5)
    expect(shown.filter((r) => r.area === 'training').length).toBeLessThanOrEqual(2)
    expect(visible(all, ['training'], []).some((r) => r.area === 'training')).toBe(false)
    expect(visible(all, [], [shown[0]!.id]).some((r) => r.id === shown[0]!.id)).toBe(false)
  })

  it('ningún texto sugiere compensar, ayunar ni culpar', () => {
    const all = JSON.stringify(es.recommendations, (_, v) =>
      typeof v === 'function' ? v('x', '1', 2) : v,
    )
    expect(all).not.toMatch(/ayun|compens|saltea|comé menos|recort|culpa|fallaste|debés|tenés que/i)
  })
})
