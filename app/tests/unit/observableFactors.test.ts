import { describe, expect, it } from 'vitest'
import { observableFactors } from '../../src/features/training/stagnation/observableFactors'

// Tramo: 2026-11-06 a 2026-12-04 (29 días). Semanas anteriores: 2026-10-09 a 2026-11-05 (28 días).
const FROM = '2026-11-06'
const TO = '2026-12-04'
const days = (from: string, count: number) =>
  Array.from({ length: count }, (_, i) =>
    new Date(Date.parse(`${from}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10),
  )
const sleep = (from: string, count: number, minutes: number) =>
  days(from, count).map((date) => ({ date, minutes }))

const base = { from: FROM, to: TO, sleep: [], sessions: [], weeklyVolume: [] }

describe('observableFactors', () => {
  it('muestra menor sueño promedio con período y cantidad de datos', () => {
    const result = observableFactors({
      ...base,
      sleep: [...sleep('2026-10-09', 28, 450), ...sleep(FROM, 29, 400)],
    })
    const factor = result.factors.find((f) => f.kind === 'sleep')!
    expect(factor.direction).toBe('lower')
    expect(factor.current).toBe(400)
    expect(factor.previous).toBe(450)
    expect(factor.periodDays).toBe(29)
    expect(factor.sampleSize).toBe(29)
  })

  it('con menos del 70 % de los días con dato el sueño se informa como faltante, no se supone', () => {
    const result = observableFactors({
      ...base,
      sleep: [...sleep('2026-10-09', 28, 450), ...sleep(FROM, 10, 300)],
    })
    expect(result.factors.find((f) => f.kind === 'sleep')).toBeUndefined()
    expect(result.missing).toContain('sleep')
  })

  it('una diferencia menor al umbral no se menciona', () => {
    const result = observableFactors({
      ...base,
      sleep: [...sleep('2026-10-09', 28, 450), ...sleep(FROM, 29, 430)],
    })
    expect(result.factors).toHaveLength(0)
    expect(result.missing).not.toContain('sleep')
  })

  it('esfuerzo promedio: pide 3 sesiones con esfuerzo en cada período', () => {
    const prev = ['2026-10-12', '2026-10-19', '2026-10-26'].map((date) => ({ date, effort: 7 }))
    const now = ['2026-11-09', '2026-11-16', '2026-11-23'].map((date) => ({ date, effort: 8.5 }))
    const result = observableFactors({ ...base, sessions: [...prev, ...now] })
    const effort = result.factors.find((f) => f.kind === 'effort')!
    expect(effort.direction).toBe('higher')
    expect(observableFactors({ ...base, sessions: [...prev, now[0]!] }).missing).toContain('effort')
  })

  it('frecuencia: una sesión menos por semana', () => {
    const prev = [
      '2026-10-12',
      '2026-10-14',
      '2026-10-19',
      '2026-10-21',
      '2026-10-26',
      '2026-10-28',
      '2026-11-02',
      '2026-11-04',
    ].map((date) => ({ date, effort: null }))
    const now = ['2026-11-09', '2026-11-23'].map((date) => ({ date, effort: null }))
    const result = observableFactors({ ...base, sessions: [...prev, ...now] })
    expect(result.factors.find((f) => f.kind === 'frequency')?.direction).toBe('lower')
  })

  it('volumen semanal del grupo: pide 2 semanas con sesiones en cada período', () => {
    const prev = [
      { weekStart: '2026-10-12', weighted: 16 },
      { weekStart: '2026-10-19', weighted: 16 },
    ]
    const now = [
      { weekStart: '2026-11-09', weighted: 10 },
      { weekStart: '2026-11-16', weighted: 10 },
    ]
    const result = observableFactors({ ...base, weeklyVolume: [...prev, ...now] })
    const volume = result.factors.find((f) => f.kind === 'volume')!
    expect(volume.direction).toBe('lower')
    expect(observableFactors({ ...base, weeklyVolume: now }).missing).toContain('volume')
  })

  it('sin ningún dato todos los factores quedan como faltantes y no se inventa nada', () => {
    const result = observableFactors(base)
    expect(result.factors).toHaveLength(0)
    expect(result.missing.sort()).toEqual(['effort', 'frequency', 'sleep', 'volume'])
  })
})
