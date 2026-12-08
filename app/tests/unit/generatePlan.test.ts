import { describe, expect, it } from 'vitest'
import {
  categoryOf,
  deviations,
  generatePlan,
  shoppingList,
  substitutes,
  targetForDay,
  totalsOf,
  type PlanFood,
} from '../../src/features/meal-plan/generatePlan'

const food = (id: string, kcal: number, protein: number, carbs: number, fat: number): PlanFood => ({
  id,
  name: id,
  basis: '100g',
  kcal,
  protein,
  carbs,
  fat,
})
const chicken = food('Pollo', 165, 31, 0, 3.6)
const turkey = food('Pavo', 160, 30, 0, 4)
const rice = food('Arroz', 130, 2.7, 28, 0.3)
const oats = food('Avena', 380, 13, 67, 7)
const oil = food('Aceite', 884, 0, 0, 100)
const FOODS = [chicken, turkey, rice, oats, oil]
const TARGET = { kcal: 2200, protein: 160, carbs: 250, fat: 62 }

describe('generatePlan', () => {
  it('clasifica por el macro que aporta', () => {
    expect([chicken, rice, oil].map(categoryOf)).toEqual(['protein', 'carbs', 'fat'])
  })

  it('con alimentos suficientes queda dentro del margen en 3, 4 y 5 comidas', () => {
    for (const meals of [3, 4, 5]) {
      const plan = generatePlan(FOODS, TARGET, meals)!
      expect(plan).toHaveLength(meals)
      expect(deviations(totalsOf(plan.flat()), TARGET)).toEqual([])
      expect(plan.flat().every((i) => i.quantity % 5 === 0 && i.quantity >= 5)).toBe(true)
    }
  })

  it('es determinista y solo usa los alimentos dados', () => {
    expect(generatePlan(FOODS, TARGET, 4)).toEqual(generatePlan([...FOODS].reverse(), TARGET, 4))
    const without = generatePlan(
      FOODS.filter((f) => f !== chicken),
      TARGET,
      4,
    )!
    expect(without.flat().some((i) => i.food.id === 'Pollo')).toBe(false)
  })

  it('sin proteína o sin carbohidratos no inventa nada', () => {
    expect(generatePlan([rice, oil], TARGET, 4)).toBeNull()
    expect(generatePlan([chicken, oil], TARGET, 4)).toBeNull()
  })

  it('informa lo que queda fuera; la proteína no tiene tope superior', () => {
    expect(deviations({ kcal: 1500, protein: 100, carbs: 250, fat: 62 }, TARGET)).toEqual([
      'energy',
      'protein',
    ])
    expect(deviations({ ...TARGET, protein: 250 }, TARGET)).toEqual([])
  })

  it('la variación está apagada por defecto y, activada, conserva el promedio semanal', () => {
    expect(targetForDay(TARGET, 'training', false, 3)).toEqual(TARGET)
    const training = targetForDay(TARGET, 'training', true, 3)
    const rest = targetForDay(TARGET, 'rest', true, 3)
    expect(training.kcal).toBeCloseTo(2310)
    expect((training.kcal * 3 + rest.kcal * 4) / 7).toBeCloseTo(2200)
    expect(training.protein).toBe(TARGET.protein)
    expect(training.fat).toBe(TARGET.fat)
  })

  it('sustituye por equivalentes de la misma categoría y ajusta la cantidad', () => {
    const [option, ...others] = substitutes({ food: chicken, quantity: 150 }, FOODS)
    expect(option).toMatchObject({ food: turkey, quantity: 155 })
    expect(others).toEqual([])
  })

  it('la lista de compras suma por alimento y redondea hacia arriba', () => {
    expect(
      shoppingList([
        { food_name: 'Arroz', reference_basis: '100g', quantity: 100.4 },
        { food_name: 'Arroz', reference_basis: '100g', quantity: 50 },
        { food_name: 'Leche', reference_basis: '100ml', quantity: 200 },
      ]),
    ).toEqual([
      { name: 'Arroz', unit: 'g', quantity: 151 },
      { name: 'Leche', unit: 'ml', quantity: 200 },
    ])
  })
})
