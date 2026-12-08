// Spec 028: generador de un día de comidas. Puro y determinista, sin IA. Para cada comida combina un alimento rico en
// proteína, uno en carbohidratos y uno en grasas, y ajusta sus cantidades por mínimos cuadrados relativos. Los valores
// de reparto y tolerancia son criterios de producto (`Documentacion/investigacion/valores-definidos-028-038.md`).

export interface PlanFood {
  id: string
  name: string
  basis: '100g' | '100ml'
  /** Por 100 g o 100 ml. */
  kcal: number
  protein: number
  carbs: number
  fat: number
}

export interface Macros {
  kcal: number
  protein: number
  carbs: number
  fat: number
}

export type Category = 'protein' | 'carbs' | 'fat'

export interface PlanItem {
  food: PlanFood
  quantity: number
}

export const SHARES: Record<number, number[]> = {
  3: [0.3, 0.4, 0.3],
  4: [0.25, 0.35, 0.1, 0.3],
  5: [0.2, 0.1, 0.3, 0.15, 0.25],
}

export const ENERGY_TOLERANCE = 0.1
export const MACRO_TOLERANCE = 0.15
export const EQUIVALENT_TOLERANCE = 0.15
export const TRAINING_BONUS = 0.05
export const PROTEIN_PER_MEAL_G_PER_KG = [0.25, 0.4] as const

const MAX_QUANTITY = 600
const STEP = 5

/** El macro que aporta más energía del alimento; la proteína gana desde un 30 % (casi siempre es lo buscado). */
export function categoryOf(food: PlanFood): Category {
  const p = food.protein * 4
  const c = food.carbs * 4
  const f = food.fat * 9
  const total = p + c + f
  if (total > 0 && p / total >= 0.3) return 'protein'
  return c >= f ? 'carbs' : 'fat'
}

export const totalsOf = (items: readonly PlanItem[]): Macros =>
  items.reduce(
    (sum, { food, quantity }) => ({
      kcal: sum.kcal + (food.kcal * quantity) / 100,
      protein: sum.protein + (food.protein * quantity) / 100,
      carbs: sum.carbs + (food.carbs * quantity) / 100,
      fat: sum.fat + (food.fat * quantity) / 100,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  )

/** Cantidades (g o ml) que mejor aproximan los macros de una comida, redondeadas a 5. */
function solve(foods: PlanFood[], target: Omit<Macros, 'kcal'>): number[] {
  const keys = ['protein', 'carbs', 'fat'] as const
  const weight = keys.map((k) => 1 / Math.max(target[k], 5) ** 2)
  const x = foods.map(() => 0)
  for (let round = 0; round < 80; round++) {
    foods.forEach((food, i) => {
      let top = 0
      let bottom = 0
      keys.forEach((k, j) => {
        const others = foods.reduce(
          (sum, other, n) => (n === i ? sum : sum + (other[k] * x[n]!) / 100),
          0,
        )
        const a = food[k] / 100
        top += weight[j]! * a * (target[k] - others)
        bottom += weight[j]! * a * a
      })
      x[i] = bottom > 0 ? Math.min(MAX_QUANTITY, Math.max(0, top / bottom)) : 0
    })
  }
  return x.map((q) => Math.round(q / STEP) * STEP)
}

/**
 * Arma las comidas de un día. Rota los alimentos de cada categoría entre comidas para no repetir siempre lo mismo.
 * Devuelve `null` si no hay al menos un alimento rico en proteína y uno en carbohidratos.
 */
export function generatePlan(
  foods: readonly PlanFood[],
  target: Macros,
  meals: number,
): PlanItem[][] | null {
  const shares = SHARES[meals] ?? SHARES[4]!
  const usable = [...foods].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
  const by = (c: Category) => usable.filter((f) => categoryOf(f) === c)
  const [proteins, carbs, fats] = [by('protein'), by('carbs'), by('fat')]
  if (proteins.length === 0 || carbs.length === 0) return null
  return shares.map((share, index) => {
    const chosen = [proteins, carbs, fats]
      .filter((list) => list.length > 0)
      .map((list) => list[index % list.length]!)
    const quantities = solve(chosen, {
      protein: target.protein * share,
      carbs: target.carbs * share,
      fat: target.fat * share,
    })
    return chosen
      .map((food, i) => ({ food, quantity: quantities[i]! }))
      .filter((item) => item.quantity >= STEP)
  })
}

/** Qué quedó fuera del margen. La proteína no tiene tope superior. */
export function deviations(
  total: Macros,
  target: Macros,
): Array<'energy' | 'protein' | 'carbs' | 'fat'> {
  const off: Array<'energy' | 'protein' | 'carbs' | 'fat'> = []
  if (Math.abs(total.kcal - target.kcal) > target.kcal * ENERGY_TOLERANCE) off.push('energy')
  if (total.protein < target.protein * (1 - MACRO_TOLERANCE)) off.push('protein')
  if (Math.abs(total.carbs - target.carbs) > target.carbs * MACRO_TOLERANCE) off.push('carbs')
  if (Math.abs(total.fat - target.fat) > target.fat * MACRO_TOLERANCE) off.push('fat')
  return off
}

/**
 * El objetivo del día. Con la variación activada, los días de entrenamiento suman 5 % (todo en carbohidratos) y los de
 * descanso bajan lo necesario para que el promedio de la semana no cambie.
 */
export function targetForDay(
  base: Macros,
  dayType: 'rest' | 'training',
  vary: boolean,
  trainingDays: number,
): Macros {
  if (!vary || trainingDays <= 0 || trainingDays >= 7) return base
  const factor =
    dayType === 'training'
      ? 1 + TRAINING_BONUS
      : (7 - (1 + TRAINING_BONUS) * trainingDays) / (7 - trainingDays)
  const extra = base.kcal * (factor - 1)
  return { ...base, kcal: base.kcal + extra, carbs: Math.max(0, base.carbs + extra / 4) }
}

const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(a, 1) * EQUIVALENT_TOLERANCE

/** Alimentos equivalentes: misma categoría y, por 100, el macro dominante y la energía dentro de ±15 %. */
export function substitutes(item: PlanItem, foods: readonly PlanFood[]): PlanItem[] {
  const category = categoryOf(item.food)
  return foods
    .filter(
      (f) =>
        f.id !== item.food.id &&
        categoryOf(f) === category &&
        near(item.food[category], f[category]) &&
        near(item.food.kcal, f.kcal),
    )
    .map((food) => ({
      food,
      quantity: Math.max(
        STEP,
        Math.round((item.quantity * item.food[category]) / food[category] / STEP) * STEP,
      ),
    }))
}

export interface ShoppingItem {
  name: string
  unit: 'g' | 'ml'
  quantity: number
}

/** Suma las cantidades de los planes confirmados por alimento (nombre de la instantánea y unidad). */
export function shoppingList(
  items: ReadonlyArray<{ food_name: string; reference_basis: string; quantity: number }>,
): ShoppingItem[] {
  const sums = new Map<string, ShoppingItem>()
  for (const item of items) {
    const unit = item.reference_basis === '100ml' ? 'ml' : 'g'
    const key = `${item.food_name}|${unit}`
    const current = sums.get(key) ?? { name: item.food_name, unit, quantity: 0 }
    sums.set(key, { ...current, quantity: current.quantity + Number(item.quantity) })
  }
  return [...sums.values()]
    .map((item) => ({ ...item, quantity: Math.ceil(item.quantity) }))
    .sort((a, b) => a.name.localeCompare(b.name))
}
