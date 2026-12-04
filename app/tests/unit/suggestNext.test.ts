// Spec 030: doble progresión con diez historiales armados a mano. Sugerencia pura, sin IA y sin guardar nada.
import { describe, expect, it } from 'vitest'
import {
  suggestNext,
  type SessionData,
  type SessionSet,
} from '../../src/features/training/progression/suggestNext'
import { defaultSetting } from '../../src/features/training/progression/defaults'

const today = '2026-12-10'
const sets = (weight: number, reps: number[], effort?: number): SessionSet[] =>
  reps.map((r) => ({
    reps: r,
    weight_kg: weight,
    ...(effort === undefined ? {} : { effort_rpe: effort }),
  }))
const session = (date: string, s: SessionSet[]): SessionData => ({ date, sets: s })
const load = (sessions: SessionData[], over: Partial<Parameters<typeof suggestNext>[0]> = {}) =>
  suggestNext({ kind: 'load', sessions, today, ...over })

describe('carga externa (8–12, 2,5 kg)', () => {
  it('1. dos sesiones al máximo con el mismo peso: sube 2,5 kg y vuelve al mínimo', () => {
    const r = load([
      session('2026-12-08', sets(60, [12, 12, 12])),
      session('2026-12-01', sets(60, [12, 12, 12])),
    ])
    expect(r).toMatchObject({ status: 'raise_weight', weightKg: 62.5, targetReps: 8 })
  })

  it('2. una sola sesión al máximo: mantiene y busca más repeticiones', () => {
    const r = load([
      session('2026-12-08', sets(60, [12, 12, 12])),
      session('2026-12-01', sets(60, [10, 9, 9])),
    ])
    expect(r).toMatchObject({
      status: 'maintain',
      reason: 'more_reps',
      weightKg: 60,
      targetReps: 12,
    })
  })

  it('3. entre el mínimo y el máximo: pide una repetición más que la última vez', () => {
    const r = load([
      session('2026-12-08', sets(50, [10, 9, 8])),
      session('2026-12-01', sets(50, [9, 9, 8])),
    ])
    expect(r).toMatchObject({ status: 'maintain', weightKg: 50, targetReps: 11 })
  })

  it('4. el esfuerzo promedio de 9,5 o más no deja subir aunque esté al máximo', () => {
    const r = load([
      session('2026-12-08', sets(60, [12, 12, 12], 9.5)),
      session('2026-12-01', sets(60, [12, 12, 12])),
    ])
    expect(r).toMatchObject({
      status: 'maintain',
      reason: 'effort_high',
      weightKg: 60,
      usedEffort: true,
    })
  })

  it('5. con esfuerzo de 9 sí sube', () => {
    const r = load([
      session('2026-12-08', sets(60, [12, 12, 12], 9)),
      session('2026-12-01', sets(60, [12, 12, 12], 9)),
    ])
    expect(r.status).toBe('raise_weight')
  })

  it('6. una sola sesión bajo el mínimo no baja la carga', () => {
    const r = load([
      session('2026-12-08', sets(80, [6, 6, 5])),
      session('2026-12-01', sets(80, [9, 8, 8])),
    ])
    expect(r).toMatchObject({ status: 'maintain', reason: 'below_min_once', weightKg: 80 })
  })

  it('7. dos sesiones seguidas bajo el mínimo: ofrece bajar 5 % (y 10 % como alternativa)', () => {
    const r = load([
      session('2026-12-08', sets(80, [6, 6, 5])),
      session('2026-12-01', sets(80, [7, 6, 6])),
    ])
    expect(r).toMatchObject({ status: 'reduce_option', weightKg: 76, altWeightKg: 72 })
  })

  it('8. cambió el peso entre sesiones: no se sube, se mantiene', () => {
    const r = load([
      session('2026-12-08', sets(62.5, [12, 12, 12])),
      session('2026-12-01', sets(60, [12, 12, 12])),
    ])
    expect(r.status).toBe('maintain')
  })

  it('9. una sola sesión: sin información suficiente', () => {
    expect(load([session('2026-12-08', sets(60, [12, 12, 12]))])).toMatchObject({
      status: 'insufficient',
      reason: 'too_few_sessions',
    })
  })

  it('10. sesiones fuera de las últimas 8 semanas no cuentan', () => {
    const r = load([
      session('2026-12-08', sets(60, [12, 12, 12])),
      session('2026-09-01', sets(60, [12, 12, 12])),
    ])
    expect(r.status).toBe('insufficient')
  })

  it('11. un incremento propio manda: 1,25 kg', () => {
    const r = load(
      [session('2026-12-08', sets(20, [12, 12])), session('2026-12-01', sets(20, [12, 12]))],
      { setting: { ...defaultSetting('load'), incrementKg: 1.25 }, customIncrement: true },
    )
    expect(r).toMatchObject({ status: 'raise_weight', weightKg: 21.25 })
  })

  it('12. tren inferior con 60 kg o más: incremento de 5 kg por defecto', () => {
    const history = [
      session('2026-12-08', sets(100, [12, 12, 12])),
      session('2026-12-01', sets(100, [12, 12, 12])),
    ]
    expect(load(history, { lowerBody: true })).toMatchObject({ weightKg: 105 })
    expect(load(history, { lowerBody: false })).toMatchObject({ weightKg: 102.5 })
    const light = [
      session('2026-12-08', sets(40, [12, 12, 12])),
      session('2026-12-01', sets(40, [12, 12, 12])),
    ]
    expect(load(light, { lowerBody: true })).toMatchObject({ weightKg: 42.5 })
  })

  it('13. el peso principal es el más usado: una serie liviana no confunde', () => {
    const r = load([
      session('2026-12-08', [...sets(60, [12, 12, 12]), { reps: 15, weight_kg: 40 }]),
      session('2026-12-01', [...sets(60, [12, 12, 12]), { reps: 15, weight_kg: 40 }]),
    ])
    expect(r).toMatchObject({ status: 'raise_weight', weightKg: 62.5 })
  })

  it('14. el criterio desactivado no sugiere nada', () => {
    const r = load([session('2026-12-08', sets(60, [12])), session('2026-12-01', sets(60, [12]))], {
      setting: { ...defaultSetting('load'), enabled: false },
    })
    expect(r.status).toBe('off')
  })
})

describe('peso corporal (8–15, sin incremento)', () => {
  const bw = (reps: number[]): SessionSet[] => reps.map((r) => ({ reps: r }))
  it('al máximo en dos sesiones: no sube peso, sugiere variante o carga', () => {
    const r = suggestNext({
      kind: 'bodyweight',
      today,
      sessions: [session('2026-12-08', bw([15, 15, 15])), session('2026-12-01', bw([15, 15, 15]))],
    })
    expect(r).toMatchObject({ status: 'range_top', weightKg: null })
  })
  it('bajo el máximo: pide una repetición más', () => {
    const r = suggestNext({
      kind: 'bodyweight',
      today,
      sessions: [session('2026-12-08', bw([12, 11, 10])), session('2026-12-01', bw([11, 10, 10]))],
    })
    expect(r).toMatchObject({ status: 'maintain', targetReps: 13 })
  })
})

describe('duración o distancia', () => {
  it('solo propone superar el valor anterior, sin rango', () => {
    const r = suggestNext({
      kind: 'timed',
      today,
      sessions: [
        session('2026-12-08', [{ duration_s: 90 }, { duration_s: 120 }]),
        session('2026-12-01', [{ duration_s: 100 }]),
      ],
    })
    expect(r).toMatchObject({ status: 'beat_previous', beat: { duration_s: 120 }, repRange: null })
  })
})

describe('propiedades', () => {
  it('es determinista y no modifica la entrada', () => {
    const data = [
      session('2026-12-08', sets(60, [12, 12, 12])),
      session('2026-12-01', sets(60, [12, 12, 12])),
    ]
    const copy = JSON.stringify(data)
    expect(load(data)).toEqual(load(data))
    expect(JSON.stringify(data)).toBe(copy)
  })
  it('no depende del orden en que llegan las sesiones', () => {
    const a = session('2026-12-08', sets(60, [12, 12, 12]))
    const b = session('2026-12-01', sets(60, [12, 12, 12]))
    expect(load([a, b])).toEqual(load([b, a]))
  })
})
