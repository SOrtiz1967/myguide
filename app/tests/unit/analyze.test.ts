import { describe, expect, it } from 'vitest'
import {
  duration,
  groupSets,
  routineObservations,
  weekObservations,
  type AnalyzedExercise,
} from '../../src/features/training/analysis/analyze'

const ex = (
  name: string,
  sets: number,
  primary: string[],
  secondary: string[] = [],
): AnalyzedExercise => ({
  name,
  sets,
  primary,
  secondary,
})
const press = ex('Press', 4, ['chest'], ['triceps'])
const row = ex('Remo', 4, ['lats', 'middle back'], ['biceps'])
const curl = ex('Curl', 3, ['biceps'])

describe('analizador de rutina', () => {
  it('cuenta como la spec 031 y no duplica dos músculos del mismo grupo', () => {
    const groups = groupSets([{ weekday: null, exercises: [press, row] }])
    expect(groups.find((g) => g.group === 'back')).toMatchObject({ direct: 4, weighted: 4 })
    expect(groups.find((g) => g.group === 'triceps')).toMatchObject({ indirect: 4, weighted: 2 })
  })

  it('estima la duración como rango con sus supuestos', () => {
    // 4 × (40+120) + 3 × (40+75) + 300 = 1285 s → 17 a 26 min
    expect(duration([press, curl])).toEqual({ min: 17, max: 26 })
  })

  it('observa ejercicios repetidos y duración mayor a la disponible', () => {
    expect(routineObservations([press, press], 10).map((o) => o.type)).toEqual([
      'repeated',
      'tooLong',
    ])
    expect(routineObservations([press], null)).toEqual([])
  })

  it('observa reparto desigual, prioridad con pocas series y días seguidos', () => {
    const groups = groupSets([
      { weekday: 1, exercises: [ex('Press', 12, ['chest']), ex('Remo', 4, ['lats'])] },
      { weekday: 2, exercises: [ex('Aperturas', 3, ['chest'])] },
    ])
    const types = weekObservations(groups, ['biceps']).map((o) => o.type)
    expect(types).toEqual(['uneven', 'priority', 'consecutive'])
  })

  it('el domingo y el lunes también son días seguidos', () => {
    const groups = groupSets([
      { weekday: 7, exercises: [press] },
      { weekday: 1, exercises: [press] },
    ])
    expect(weekObservations(groups, [])).toMatchObject([{ type: 'consecutive', days: [7, 1] }])
  })
})
