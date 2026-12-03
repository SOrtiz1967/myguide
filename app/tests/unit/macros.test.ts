// Spec 027 (FR-002, FR-004, FR-007, FR-008, FR-012): rangos de macros, calculados a mano para perfiles concretos.
import { describe, expect, it } from 'vitest'
import { computePlan, type PlanInput, type PlanResult } from '../../src/features/plan/calorie'
import { kcalOf, macroTargets } from '../../src/features/plan/macros'

const base: PlanInput = {
  sex: 'male',
  ageYears: 30,
  heightCm: 180,
  weightKg: 80,
  job: 'mixed',
  experience: 'intermediate',
  goal: 'muscle_gain',
  sessionsPerWeek: 4,
  sessionsBasis: 'declared',
}

const targets = (input: PlanInput) => macroTargets(input, computePlan(input))!

describe('perfiles calculados a mano', () => {
  // RMR 1780, base 2670, entrenos 160, mantenimiento 2830, +10 % → 3110 kcal.
  // Proteína 1,6 y 2,2 g/kg → 130 y 175 g. Grasas: piso 20 % (69,1 g) y tope por kilo (80 g) → 70 y 80 g.
  // Hidratos: (3110 − 4·175 − 9·80)/4 = 422,5 y (3110 − 4·130 − 9·70)/4 = 490 → 425 y 490 g.
  it('A: hombre, 80 kg, ganar músculo', () => {
    const t = targets(base)
    expect(t.energyKcal).toBe(3110)
    expect(t.protein).toMatchObject({ minG: 130, maxG: 175, extendedMaxG: null })
    expect(t.fat).toMatchObject({ minG: 70, maxG: 80 })
    expect(t.carbs).toEqual({ minG: 425, maxG: 490 })
    expect(t.fits).toBe(true)
  })

  // RMR 1330,25, base 1795,8, entrenos 90, mantenimiento 1890, −17 % → 1570 kcal. Proteína 1,8–2,2 g/kg → 110–130 g
  // (y 145 g como opción a 2,4 g/kg). Grasas 36→35 y 60 g. Hidratos (1570−520−540)/4=127,5→130 y (1570−440−315)/4=203,75→205.
  it('B: mujer, 60 kg, perder grasa', () => {
    const t = targets({
      ...base,
      sex: 'female',
      weightKg: 60,
      heightCm: 165,
      ageYears: 28,
      job: 'sedentary',
      sessionsPerWeek: 3,
      experience: 'beginner',
      goal: 'fat_loss',
    })
    expect(t.energyKcal).toBe(1570)
    expect(t.protein).toMatchObject({ minG: 110, maxG: 130, extendedMaxG: 145 })
    expect(t.fat).toMatchObject({ minG: 35, maxG: 60 })
    expect(t.carbs).toEqual({ minG: 130, maxG: 205 })
  })

  // IMC 17,6: sin déficit (spec 015), la energía es el mantenimiento de 1.700 kcal y se informa.
  it('C: IMC bajo y perder grasa: sin déficit y con la nota', () => {
    const t = targets({
      ...base,
      sex: 'female',
      weightKg: 48,
      heightCm: 165,
      ageYears: 25,
      job: 'sedentary',
      sessionsPerWeek: 2,
      goal: 'fat_loss',
    })
    expect(t.energyKcal).toBe(1700)
    expect(t.notes).toContain('lowBmi')
    expect(t.protein).toMatchObject({ minG: 85, maxG: 105 })
    expect(t.fat).toMatchObject({ minG: 40, maxG: 50 })
    expect(t.carbs).toEqual({ minG: 210, maxG: 250 })
  })

  it('D: recomposición usa el rango de proteína de perder grasa, sin cambiar la energía', () => {
    const recomposition = targets({ ...base, goal: 'recomposition' })
    expect(recomposition.protein).toMatchObject({ minG: 145, maxG: 175 })
    expect(recomposition.energyKcal).toBe(2830)
  })

  it('E: mayor de 65 años lleva la nota y mantiene la proteína por encima de 1,0–1,2 g/kg', () => {
    const t = targets({ ...base, ageYears: 70 })
    expect(t.notes).toContain('older')
    expect(t.protein.minG / base.weightKg).toBeGreaterThanOrEqual(1.2)
  })
})

describe('reglas generales', () => {
  it('es determinista: la misma entrada da el mismo resultado', () => {
    expect(targets(base)).toEqual(targets(base))
  })

  it('FR-008: a menores de 18 años no se les propone nada', () => {
    expect(
      macroTargets({ ...base, ageYears: 17 }, computePlan({ ...base, ageYears: 17 })),
    ).toBeNull()
    expect(computePlan({ ...base, ageYears: 17 }).proteinRangeG).toBeNull()
  })

  it('la energía de la spec 015 no cambia al agregar los macros', () => {
    const plan = computePlan(base)
    expect(plan.target).toBe(3110)
    expect(plan.maintenance).toBe(2830)
    expect(plan.proteinRangeG).toEqual({ minG: 130, maxG: 175 })
    expect(plan.carbsRangeG).toEqual({ minG: 425, maxG: 490 })
  })

  it('FR-002: la proteína no supera 2,2 g/kg en la propuesta; más solo como opción', () => {
    for (const goal of ['muscle_gain', 'fat_loss', 'recomposition'] as const) {
      const t = targets({ ...base, goal })
      expect(t.protein.maxPerKg).toBeLessThanOrEqual(2.2)
      expect(t.protein.maxG).toBeLessThanOrEqual(Math.round((2.2 * base.weightKg) / 5) * 5)
    }
    expect(targets({ ...base, goal: 'fat_loss' }).protein.extendedMaxG).not.toBeNull()
    expect(targets(base).protein.extendedMaxG).toBeNull()
  })

  it('las grasas respetan el 20 % y el 35 % de la energía', () => {
    for (const input of [base, { ...base, goal: 'fat_loss' as const }]) {
      const t = targets(input)
      expect((t.fat.minG * 9) / t.energyKcal).toBeGreaterThanOrEqual(0.19)
      expect((t.fat.maxG * 9) / t.energyKcal).toBeLessThanOrEqual(0.36)
    }
  })

  it('la suma de 4/9/4 kcal/g en los extremos coincide con la energía, con el redondeo a 5 g', () => {
    for (const goal of ['muscle_gain', 'fat_loss', 'recomposition'] as const) {
      const t = targets({ ...base, goal })
      expect(
        Math.abs(kcalOf(t.protein.maxG, t.fat.maxG, t.carbs.minG) - t.energyKcal),
      ).toBeLessThan(60)
      expect(
        Math.abs(kcalOf(t.protein.minG, t.fat.minG, t.carbs.maxG) - t.energyKcal),
      ).toBeLessThan(60)
    }
  })

  it('si los rangos no entran en la energía, se prioriza la energía y se informa', () => {
    const plan = {
      ...computePlan({ ...base, weightKg: 100, goal: 'fat_loss' }),
      target: 1200,
    } as PlanResult
    const t = macroTargets({ ...base, weightKg: 100, goal: 'fat_loss' }, plan)!
    expect(t.fits).toBe(false)
    expect(t.notes).toContain('energyPriority')
    expect(t.carbs.minG).toBe(0)
    expect(t.carbs.maxG).toBeGreaterThanOrEqual(t.carbs.minG)
    expect(t.fat.maxG).toBeGreaterThanOrEqual(t.fat.minG)
  })
})
