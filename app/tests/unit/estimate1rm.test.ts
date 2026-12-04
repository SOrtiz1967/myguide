import { describe, expect, it } from 'vitest'
import {
  e1rmMargin,
  epley,
  isDeadlift,
  isSignificantGain,
  roundToHalf,
} from '../../src/features/training/records/estimate1rm'
import {
  baselinesOf,
  currentRecords,
  newRecordsOf,
  previousOf,
  toEvent,
  type RecordEvent,
} from '../../src/features/training/records/recordTypes'
import { describeRecord } from '../../src/features/training/records/recordText'

describe('epley', () => {
  it('peso × (1 + reps / 30) solo con 1 a 10 repeticiones', () => {
    expect(epley(60, 10)).toBeCloseTo(80)
    expect(epley(100, 1)).toBeCloseTo(103.33, 2)
    expect(epley(100, 11)).toBeNull()
    expect(epley(100, 12)).toBeNull()
    expect(epley(100, 0)).toBeNull()
    expect(epley(0, 5)).toBeNull()
  })
  it('margen de ±5 % hasta 5 repeticiones y ±8 % de 6 a 10', () => {
    expect(e1rmMargin(3)).toBe(0.05)
    expect(e1rmMargin(5)).toBe(0.05)
    expect(e1rmMargin(6)).toBe(0.08)
    expect(e1rmMargin(10)).toBe(0.08)
  })
  it('redondea a 0,5 kg y reconoce el peso muerto', () => {
    expect(roundToHalf(36.67)).toBe(36.5)
    expect(roundToHalf(36.8)).toBe(37)
    expect(isDeadlift('Peso muerto rumano')).toBe(true)
    expect(isDeadlift('Deadlift')).toBe(true)
    expect(isDeadlift('Press banca')).toBe(false)
  })
  it('un progreso significativo en una sesión necesita 8 % o más', () => {
    expect(isSignificantGain(100, 107.9)).toBe(false)
    expect(isSignificantGain(100, 108)).toBe(true)
    expect(isSignificantGain(0, 10)).toBe(false)
  })
})

const ev = (over: Partial<RecordEvent>): RecordEvent => ({
  type: 'max_weight',
  repRange: null,
  value: 25,
  weightKg: 25,
  reps: 10,
  sessionId: 's1',
  sessionDate: '2026-10-01',
  setPosition: 1,
  isBaseline: true,
  ...over,
})

describe('eventos de récord', () => {
  const events = [
    ev({}),
    ev({ type: 'reps_at_weight', value: 10, weightKg: 25 }),
    ev({
      value: 27.5,
      weightKg: 27.5,
      sessionId: 's2',
      sessionDate: '2026-10-08',
      isBaseline: false,
    }),
    ev({ type: 'reps_at_weight', value: 12, weightKg: 25, sessionId: 's2', isBaseline: false }),
    ev({ type: 'reps_at_weight', value: 10, weightKg: 27.5, sessionId: 's2', isBaseline: true }),
  ]
  it('convierte filas y descarta tipos desconocidos', () => {
    const row = {
      record_type: 'max_weight',
      rep_range: null,
      value: '27.50',
      weight_kg: '27.50',
      reps: 10,
      session_id: 's',
      session_date: '2026-10-08',
      set_position: 1,
      is_baseline: false,
    }
    expect(toEvent(row)?.value).toBe(27.5)
    expect(toEvent({ ...row, record_type: 'otro' })).toBeNull()
  })
  it('el récord vigente es el último evento de cada línea (un peso por línea en repeticiones)', () => {
    const current = currentRecords(events)
    expect(current.map((e) => `${e.type}:${e.weightKg}:${e.value}`).sort()).toEqual([
      'max_weight:27.5:27.5',
      'reps_at_weight:25:12',
      'reps_at_weight:27.5:10',
    ])
  })
  it('los récords nuevos de una sesión no incluyen los puntos de partida', () => {
    expect(newRecordsOf(events, 's2').map((e) => e.type)).toEqual(['max_weight', 'reps_at_weight'])
    expect(baselinesOf(events, 's1')).toHaveLength(2)
    expect(newRecordsOf(events, 's1')).toHaveLength(0)
  })
  it('encuentra el evento anterior de la misma línea', () => {
    expect(previousOf(events, events[2]!)?.value).toBe(25)
    expect(previousOf(events, events[0]!)).toBeNull()
  })
  it('describe cada tipo con su unidad y el 1RM como estimación con margen', () => {
    expect(describeRecord(ev({}))).toBe('25 kg × 10')
    expect(describeRecord(ev({ type: 'best_e1rm', value: 36.67, reps: 10 }))).toBe(
      '≈ 36,5 kg (estimación, ±8%)',
    )
    expect(describeRecord(ev({ type: 'best_e1rm', value: 35, reps: 5 }))).toContain('±5%')
    expect(
      describeRecord(ev({ type: 'best_duration', value: 75, weightKg: null, reps: null })),
    ).toMatch(/1/)
  })
})
