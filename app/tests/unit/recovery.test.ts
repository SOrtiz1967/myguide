import { describe, expect, it } from 'vitest'
import {
  findPatterns,
  type PatternSession,
} from '../../src/features/training/recovery/findPatterns'
import { performanceIndices } from '../../src/features/training/recovery/performanceIndex'
import {
  persistentSignal,
  type SignalCheck,
} from '../../src/features/training/recovery/persistentSignal'

const date = (offset: number) =>
  new Date(Date.parse('2026-09-01T00:00:00Z') + offset * 86_400_000).toISOString().slice(0, 10)

describe('performanceIndices', () => {
  const vol = (exerciseId: string, n: number, volume: number) => ({
    exerciseId,
    sessionId: `s${n}`,
    date: date(n * 7),
    volume,
  })
  // dos ejercicios, 6 sesiones; desde la quinta hay 4 previas de cada uno
  const items = [1, 2, 3, 4, 5, 6].flatMap((n) => [vol('a', n, 1000), vol('b', n, 500)])

  it('volumen sobre la mediana de las 4 sesiones previas, mediana entre ejercicios', () => {
    const result = performanceIndices(items)
    expect(result.find((s) => s.sessionId === 's5')).toMatchObject({ index: 1, exercisesUsed: 2 })
    expect(result.find((s) => s.sessionId === 's4')?.index).toBeNull()
  })

  it('una sesión más floja baja el índice', () => {
    const weak = items.map((i) => (i.sessionId === 's6' ? { ...i, volume: i.volume * 0.8 } : i))
    expect(performanceIndices(weak).find((s) => s.sessionId === 's6')?.index).toBeCloseTo(0.8)
  })

  it('con un solo ejercicio comparable no hay índice', () => {
    const one = items.filter((i) => i.exerciseId === 'a')
    expect(performanceIndices(one).every((s) => s.index === null)).toBe(true)
  })
})

describe('findPatterns', () => {
  const session = (
    n: number,
    index: number,
    sleepMinutes: number | null,
    fatigue: number | null = null,
  ): PatternSession => ({
    date: date(n),
    index,
    sleepMinutes,
    fatigue,
  })

  it('muestra el patrón con 8 sesiones, 3 en cada grupo y una diferencia de 10 % o más', () => {
    const sessions = [
      session(1, 0.85, 300),
      session(2, 0.88, 330),
      session(3, 0.9, 340),
      session(4, 1, 450),
      session(5, 1.02, 480),
      session(6, 0.98, 420),
      session(7, 1, 460),
      session(8, 1.01, 440),
    ]
    const [pattern] = findPatterns(sessions)
    expect(pattern).toMatchObject({
      factor: 'short_sleep',
      sessions: 8,
      withFactor: 3,
      withoutFactor: 5,
    })
    expect(pattern!.difference).toBeLessThan(-0.1)
  })

  it('con menos de 8 sesiones o menos de 3 en un grupo no muestra nada', () => {
    const few = [
      session(1, 0.8, 300),
      session(2, 0.8, 300),
      session(3, 0.8, 300),
      session(4, 1, 450),
      session(5, 1, 450),
    ]
    expect(findPatterns(few)).toEqual([])
    const unbalanced = [
      session(1, 0.8, 300),
      session(2, 0.8, 300),
      ...[3, 4, 5, 6, 7, 8].map((n) => session(n, 1, 450)),
    ]
    expect(findPatterns(unbalanced)).toEqual([])
  })

  it('una diferencia bajo el ruido no se reporta y los datos faltantes no entran', () => {
    const small = [1, 2, 3]
      .map((n) => session(n, 0.96, 300))
      .concat([4, 5, 6, 7, 8].map((n) => session(n, 1, 450)))
    expect(findPatterns(small)).toEqual([])
    const missing = small.map((s) => ({ ...s, sleepMinutes: null }))
    expect(findPatterns(missing)).toEqual([])
  })

  it('con 8 sesiones por grupo alcanza una diferencia de 6 %', () => {
    const sessions = [
      ...Array.from({ length: 8 }, (_, i) => session(i + 1, 0.93, 300)),
      ...Array.from({ length: 8 }, (_, i) => session(i + 10, 1, 450)),
    ]
    expect(findPatterns(sessions)).toHaveLength(1)
  })

  it('el factor de fatiga usa el chequeo previo', () => {
    const sessions = [
      ...[1, 2, 3].map((n) => session(n, 0.8, null, 5)),
      ...[4, 5, 6, 7, 8].map((n) => session(n, 1, null, 2)),
    ]
    expect(findPatterns(sessions)[0]?.factor).toBe('high_fatigue')
  })
})

describe('persistentSignal', () => {
  const check = (n: number, fatigue: number | null, energy: number | null = null): SignalCheck => ({
    date: date(n),
    fatigue,
    energy,
  })

  it('5 chequeos seguidos con fatiga alta que abarquen 14 días', () => {
    const checks = [0, 4, 8, 11, 14].map((n) => check(n, 4))
    expect(persistentSignal(checks)).toMatchObject({ kind: 'fatigue', checks: 5, spanDays: 15 })
  })

  it('no hay señal con menos de 5 chequeos o con menos de 14 días', () => {
    expect(persistentSignal([0, 4, 8, 14].map((n) => check(n, 5)))).toBeNull()
    expect(persistentSignal([0, 2, 4, 6, 8].map((n) => check(n, 5)))).toBeNull()
  })

  it('un chequeo sin fatiga alta corta la racha; solo cuenta la racha más reciente', () => {
    const checks = [0, 4, 8, 11, 14].map((n) => check(n, 4))
    expect(persistentSignal([...checks, check(18, 2)])).toBeNull()
    expect(persistentSignal([...checks, check(18, 3)])).toBeNull()
    expect(persistentSignal([check(-3, 1), ...checks])?.checks).toBe(5)
  })

  it('energía baja declarada también cuenta', () => {
    const checks = [0, 4, 8, 11, 14].map((n) => check(n, null, 2))
    expect(persistentSignal(checks)?.kind).toBe('energy')
  })
})
