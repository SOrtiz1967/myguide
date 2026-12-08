// Spec 026 (FR-006, FR-007): recalcular un ítem estimado desde la estimación original, sin IA y sin inventar valores.
import { describe, expect, it } from 'vitest'
import {
  parseFactor,
  scaledQuantityText,
  scaleEstimate,
  type OriginalEstimate,
} from '../../src/features/meals/estimateScale'

const original: OriginalEstimate = {
  name: 'Milanesa',
  quantity_text: '2 unidades',
  energy_kcal: 520,
  protein_g: 44,
  fat_g: 24.3,
  sodium_mg: 910,
}

describe('scaleEstimate', () => {
  it('multiplica cada valor y conserva la precisión de pantalla', () => {
    const half = scaleEstimate(original, 0.5)
    expect(half.energy_kcal).toBe(260)
    expect(half.protein_g).toBe(22)
    expect(half.fat_g).toBe(12.2)
    expect(half.sodium_mg).toBe(455)
  })

  it('lo que la estimación no tenía sigue sin dato: no pasa a 0', () => {
    const scaled = scaleEstimate(original, 2)
    expect(scaled.carbs_g).toBeNull()
    expect(scaled.fiber_g).toBeNull()
    expect(scaled.sugars_g).toBeNull()
  })

  it('con 1 devuelve la estimación original y es determinista', () => {
    expect(scaleEstimate(original, 1)).toEqual(scaleEstimate(original, 1))
    expect(scaleEstimate(original, 1).energy_kcal).toBe(520)
    expect(scaleEstimate(original, 1).fat_g).toBe(24.3)
  })

  it('escalar y volver a la original no acumula error', () => {
    const there = scaleEstimate(original, 1.5)
    expect(there.energy_kcal).toBe(780)
    expect(scaleEstimate(original, 1).energy_kcal).toBe(520)
  })
})

describe('parseFactor', () => {
  it('acepta coma o punto y rechaza lo fuera de 0,1 a 10', () => {
    expect(parseFactor('1,5')).toBe(1.5)
    expect(parseFactor('0.5')).toBe(0.5)
    expect(parseFactor('')).toBeNull()
    expect(parseFactor('0')).toBeNaN()
    expect(parseFactor('11')).toBeNaN()
    expect(parseFactor('-1')).toBeNaN()
    expect(parseFactor('abc')).toBeNaN()
  })
})

describe('scaledQuantityText', () => {
  it('muestra el multiplicador junto a la cantidad original y con 1 la restituye', () => {
    expect(scaledQuantityText(original, 1.5)).toBe('1,5 × (2 unidades)')
    expect(scaledQuantityText(original, 1)).toBe('2 unidades')
    expect(scaledQuantityText({ name: 'x' }, 2)).toBe('2 × la estimación')
    expect(scaledQuantityText({ name: 'x' }, 1)).toBeNull()
  })
})
