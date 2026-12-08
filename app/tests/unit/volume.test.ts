import { describe, expect, it } from 'vitest'
import { groupOf } from '../../src/features/training/volume/muscleGroups'
import {
  bandOf,
  compareWith,
  exceedsSessionLimit,
  fullBodySets,
  summarizeWeeks,
  trendOf,
  type VolumeRow,
  type WeekInfo,
} from '../../src/features/training/volume/volume'

const row = (over: Partial<VolumeRow>): VolumeRow => ({
  week_start: '2026-11-02',
  muscle: 'chest',
  direct_sets: 0,
  indirect_sets: 0,
  days: [],
  direct_days: [],
  session_ids: [],
  direct_session_ids: [],
  ...over,
})
const info = (week_start: string, sessions = 1): WeekInfo => ({
  week_start,
  sessions,
  sets_without_muscle: 0,
  light_sets: 0,
})
// hoy: miércoles 2026-11-11 → semana en curso: 2026-11-09
const TODAY = '2026-11-11'

describe('muscleGroups', () => {
  it('agrupa los músculos del catálogo y deja full_body aparte', () => {
    expect(groupOf('lats')).toBe('back')
    expect(groupOf('middle back')).toBe('back')
    expect(groupOf('lower back')).toBe('back')
    expect(groupOf('adductors')).toBe('hips')
    expect(groupOf('quadriceps')).toBe('quadriceps')
    expect(groupOf('full_body')).toBeNull()
    expect(groupOf('desconocido')).toBeNull()
  })
})

describe('summarizeWeeks', () => {
  it('pondera las indirectas por 0,5 y no cuenta dos veces el mismo día al unir músculos', () => {
    const rows = [
      row({
        muscle: 'lats',
        direct_sets: 4,
        indirect_sets: 2,
        days: ['2026-11-02', '2026-11-04'],
        direct_days: ['2026-11-02'],
        session_ids: ['a', 'b'],
        direct_session_ids: ['a'],
      }),
      row({
        muscle: 'middle back',
        direct_sets: 4,
        days: ['2026-11-02'],
        direct_days: ['2026-11-02'],
        session_ids: ['a'],
        direct_session_ids: ['a'],
      }),
    ]
    const [week] = summarizeWeeks(rows, [info('2026-11-02')], '2026-11-02', 1)
    const back = week!.groups.find((g) => g.group === 'back')!
    expect(back.direct).toBe(8)
    expect(back.indirect).toBe(2)
    expect(back.weighted).toBe(9)
    expect(back.days).toBe(2)
    expect(back.directDays).toBe(1)
    expect(back.perSession).toBe(8)
  })

  it('marca la semana en curso, completa semanas sin sesiones y deja los grupos sin series en 0', () => {
    const weeks = summarizeWeeks([], [info('2026-11-02')], TODAY, 3)
    expect(weeks.map((w) => w.weekStart)).toEqual(['2026-10-26', '2026-11-02', '2026-11-09'])
    expect(weeks.map((w) => w.sessions)).toEqual([0, 1, 0])
    expect(weeks.map((w) => w.inProgress)).toEqual([false, false, true])
    expect(weeks[1]!.groups.every((g) => g.weighted === 0 && g.perSession === null)).toBe(true)
  })

  it('full_body se informa aparte', () => {
    const rows = [row({ muscle: 'full_body', direct_sets: 3 })]
    expect(fullBodySets(rows, '2026-11-02')).toBe(3)
    const [week] = summarizeWeeks(rows, [info('2026-11-02')], '2026-11-02', 1)
    expect(week!.groups.every((g) => g.weighted === 0)).toBe(true)
  })
})

describe('bandOf', () => {
  it('separa sin series, muy pocas, por debajo, referencia y por encima, sin techo duro', () => {
    expect(bandOf(0)).toBe('none')
    expect(bandOf(3.5)).toBe('veryLow')
    expect(bandOf(4)).toBe('low')
    expect(bandOf(9.5)).toBe('low')
    expect(bandOf(10)).toBe('guide')
    expect(bandOf(20)).toBe('guide')
    expect(bandOf(20.5)).toBe('high')
  })
  it('avisa suave por más de 12 series directas en una sesión', () => {
    expect(exceedsSessionLimit(12)).toBe(false)
    expect(exceedsSessionLimit(13)).toBe(true)
    expect(exceedsSessionLimit(null)).toBe(false)
  })
})

describe('compareWith', () => {
  const rowsFor = (starts: string[], direct: number) =>
    starts.map((s) =>
      row({
        week_start: s,
        muscle: 'chest',
        direct_sets: direct,
        direct_session_ids: ['x'],
        session_ids: ['x'],
      }),
    )
  const starts = ['2026-10-12', '2026-10-19', '2026-10-26', '2026-11-02', '2026-11-09']

  it('promedia las últimas 4 semanas cerradas con sesiones', () => {
    const rows = rowsFor(starts, 10)
    const weeks = summarizeWeeks(
      rows,
      starts.map((s) => info(s)),
      TODAY,
      5,
    )
    const result = compareWith(weeks, '2026-11-09')
    expect(result.status).toBe('ok')
    expect(result.weeksUsed).toBe(4)
    expect(result.average.chest).toBe(10)
  })

  it('con menos de 3 semanas con sesiones no hay información suficiente', () => {
    const weeks = summarizeWeeks([], [info('2026-10-26'), info('2026-11-02')], TODAY, 5)
    expect(compareWith(weeks, '2026-11-09').status).toBe('insufficient')
  })

  it('las semanas sin sesiones no entran en el promedio y la en curso tampoco', () => {
    const weeks = summarizeWeeks(
      rowsFor(starts, 10),
      [info('2026-10-19'), info('2026-10-26'), info('2026-11-02'), info('2026-11-09')],
      TODAY,
      5,
    )
    const result = compareWith(weeks, '2026-11-09')
    expect(result.weeksUsed).toBe(3)
    expect(compareWith(weeks, '2026-11-02').status).toBe('insufficient')
  })
})

describe('trendOf', () => {
  it('es similar dentro de ±15 % y sin base si el promedio es 0', () => {
    expect(trendOf(11, 10).trend).toBe('similar')
    expect(trendOf(12, 10).trend).toBe('up')
    expect(trendOf(8, 10).trend).toBe('down')
    expect(trendOf(5, 0)).toEqual({ trend: 'up', change: null })
    expect(trendOf(0, 0).trend).toBe('similar')
  })
})
