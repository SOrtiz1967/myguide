// Spec 027: el objetivo de macros de un día es el del cambio más reciente que ya regía; un cambio no reescribe el pasado.
import { describe, expect, it } from 'vitest'
import { macroGoalOn, type MacroGoalChange } from '../../src/features/goals/macroGoal'

const change = (
  effective_from: string,
  created_at: string,
  protein: [number, number] | null,
): MacroGoalChange => ({
  effective_from,
  protein_min_g: protein?.[0] ?? null,
  protein_max_g: protein?.[1] ?? null,
  fat_min_g: protein ? 60 : null,
  fat_max_g: protein ? 90 : null,
  carbs_min_g: protein ? 200 : null,
  carbs_max_g: protein ? 300 : null,
  method: 'manual',
  inputs: {},
  created_at,
})

const history = [
  change('2026-11-12', '2026-11-12T15:00:00Z', null),
  change('2026-11-09', '2026-11-09T15:00:00Z', [150, 190]),
  change('2026-11-02', '2026-11-02T15:00:00Z', [140, 180]),
]

describe('macroGoalOn', () => {
  it('antes del primer cambio no hay objetivo', () => {
    expect(macroGoalOn(history, '2026-11-01')).toBeNull()
  })
  it('cada día usa el cambio que regía entonces', () => {
    expect(macroGoalOn(history, '2026-11-05')?.protein_g).toEqual({ min: 140, max: 180 })
    expect(macroGoalOn(history, '2026-11-09')?.protein_g).toEqual({ min: 150, max: 190 })
  })
  it('quitar el objetivo rige desde ese día y no toca los anteriores', () => {
    expect(macroGoalOn(history, '2026-11-12')).toBeNull()
    expect(macroGoalOn(history, '2026-11-11')?.protein_g).toEqual({ min: 150, max: 190 })
  })
  it('de dos cambios el mismo día rige el último guardado', () => {
    const same = [
      change('2026-11-09', '2026-11-09T18:00:00Z', [160, 200]),
      change('2026-11-09', '2026-11-09T15:00:00Z', [150, 190]),
    ]
    expect(macroGoalOn(same, '2026-11-09')?.protein_g).toEqual({ min: 160, max: 200 })
  })
  it('un valor único queda como rango de un solo valor solo si min y max coinciden', () => {
    expect(
      macroGoalOn([change('2026-11-02', '2026-11-02T15:00:00Z', [140, 140])], '2026-11-02')
        ?.protein_g,
    ).toEqual({ min: 140, max: 140 })
  })
})
