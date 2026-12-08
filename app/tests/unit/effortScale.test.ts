// Spec 029: conversiones RIR↔RPE, rango principal y texto de las series con esfuerzo.
import { describe, expect, it } from 'vitest'
import { es } from '../../src/copy/es'
import {
  anySetEffort,
  describeSet,
  effortInput,
  effortOptions,
  effortRange,
  equivalence,
  formatEffort,
  isMainRange,
  isValidRpe,
  parseEffortInput,
  rirToRpe,
  rpeToRir,
} from '../../src/features/training/effortScale'
import { parseSet, emptySetInput } from '../../src/features/training/schema'

describe('conversiones', () => {
  it('RIR = 10 − RPE en los dos sentidos', () => {
    expect(rirToRpe(2)).toBe(8)
    expect(rirToRpe(0)).toBe(10)
    expect(rirToRpe(9)).toBe(1)
    expect(rpeToRir(8)).toBe(2)
    expect(rpeToRir(8.5)).toBe(1.5)
  })

  it('RPE válido: de 1 a 10 en pasos de 0,5', () => {
    for (const ok of [1, 1.5, 6, 8.5, 10]) expect(isValidRpe(ok)).toBe(true)
    for (const bad of [0, 0.5, 10.5, 7.3, Number.NaN, 11]) expect(isValidRpe(bad)).toBe(false)
  })

  it('el rango principal es RIR 0–4 (RPE 6–10)', () => {
    expect(isMainRange(10)).toBe(true)
    expect(isMainRange(6)).toBe(true)
    expect(isMainRange(5.5)).toBe(false)
    expect(isMainRange(1)).toBe(false)
  })
})

describe('texto', () => {
  it('se muestra en la escala elegida, sin tocar el valor guardado', () => {
    expect(formatEffort(8, 'rir')).toBe('2 RIR')
    expect(formatEffort(8, 'rpe')).toBe('RPE 8')
    expect(formatEffort(8.5, 'rir')).toBe('1,5 RIR')
    expect(formatEffort(10, 'rir')).toBe('0 RIR')
  })

  it('muestra la equivalencia usada', () => {
    expect(equivalence(8)).toBe('RIR 2 ≈ RPE 8')
  })

  it('el selector ofrece RIR 0–4 como principal y 5–9 como aproximado', () => {
    const rir = effortOptions('rir')
    expect(rir.main).toEqual([10, 9, 8, 7, 6])
    expect(rir.light).toEqual([5, 4, 3, 2, 1])
    const rpe = effortOptions('rpe')
    expect(rpe.main).toEqual([10, 9.5, 9, 8.5, 8, 7.5, 7, 6.5, 6])
    expect(rpe.light[0]).toBe(5.5)
    expect(rpe.light.at(-1)).toBe(1)
  })
})

describe('borrador de la serie', () => {
  it('lee vacío, válido e inválido', () => {
    expect(parseEffortInput('')).toBeNull()
    expect(parseEffortInput('8')).toBe(8)
    expect(parseEffortInput('8,5')).toBe(8.5)
    expect(parseEffortInput('11')).toBeNaN()
    expect(parseEffortInput('abc')).toBeNaN()
    expect(effortInput(null)).toBe('')
    expect(effortInput(8.5)).toBe('8.5')
  })

  it('parseSet devuelve esfuerzo y nota, y nunca inventa un valor', () => {
    const none = parseSet('reps_weight', { ...emptySetInput(), reps: '8', weight_kg: '60' })
    expect(none.effort_rpe).toBeNull()
    expect(none.note).toBeNull()
    const full = parseSet('reps_weight', {
      ...emptySetInput(),
      reps: '8',
      weight_kg: '60',
      effort: '8.5',
      note: '  fácil  ',
    })
    expect(full.effort_rpe).toBe(8.5)
    expect(full.note).toBe('fácil')
    expect(full.errors).toEqual({})
  })

  it('parseSet rechaza un esfuerzo fuera de rango y una nota de más de 200 caracteres', () => {
    const bad = parseSet('reps_weight', {
      ...emptySetInput(),
      reps: '8',
      effort: '12',
      note: 'x'.repeat(201),
    })
    expect(bad.errors.effort_rpe).toBe(es.training.validation.effort)
    expect(bad.errors.note).toBe(es.training.validation.setNote)
  })

  it('una serie con solo esfuerzo está vacía: no se guarda', () => {
    expect(parseSet('reps_weight', { ...emptySetInput(), effort: '8' }).empty).toBe(true)
  })
})

describe('series con esfuerzo', () => {
  it('describe cada serie y marca «sin dato» solo cuando otra serie sí tiene esfuerzo', () => {
    const withEffort = { reps: 8, weight_kg: 60, effort_rpe: 8 }
    const without = { reps: 8, weight_kg: 60 }
    expect(describeSet('reps_weight', withEffort, 'rir', true)).toBe(
      '8 repeticiones · 60 kg · 2 RIR',
    )
    expect(describeSet('reps_weight', without, 'rir', true)).toBe(
      `8 repeticiones · 60 kg · ${es.training.setEffort.effortMissing}`,
    )
    // Un historial viejo, sin esfuerzo en ninguna serie, se ve exactamente como antes.
    expect(describeSet('reps_weight', without, 'rir', false)).toBe('8 repeticiones · 60 kg')
  })

  it('dos series con igual peso y repeticiones y distinto esfuerzo se muestran distintas', () => {
    const a = describeSet('reps_weight', { reps: 8, weight_kg: 60, effort_rpe: 7 }, 'rir', true)
    const b = describeSet('reps_weight', { reps: 8, weight_kg: 60, effort_rpe: 9.5 }, 'rir', true)
    expect(a).not.toBe(b)
  })

  it('el cambio de escala no cambia el dato', () => {
    const set = { reps: 5, weight_kg: 100, effort_rpe: 9 }
    expect(describeSet('reps_weight', set, 'rpe', true)).toContain('RPE 9')
    expect(describeSet('reps_weight', set, 'rir', true)).toContain('1 RIR')
  })

  it('rango y presencia de esfuerzo', () => {
    expect(effortRange([{ effort_rpe: 7 }, {}, { effort_rpe: 9 }])).toEqual({ min: 7, max: 9 })
    expect(effortRange([{}, {}])).toBeNull()
    expect(anySetEffort([{}, { effort_rpe: 8 }])).toBe(true)
    expect(anySetEffort([{}, { effort_rpe: null }])).toBe(false)
  })
})

describe('textos', () => {
  it('la ayuda menciona el margen de error y que el fallo no es necesario, sin juzgar', () => {
    const text = JSON.stringify(es.training.setEffort).toLowerCase()
    expect(text).toContain('±1 repetición')
    expect(text).toContain('fallo no es necesario')
    for (const word of ['debes', 'tienes que', 'deberías', 'mal ', 'perezos']) {
      expect(text).not.toContain(word)
    }
  })
})
