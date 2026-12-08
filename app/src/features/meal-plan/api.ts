import { es } from '../../copy/es'
import { saveRemotely } from '../../lib/mutation'
import { supabase } from '../../lib/supabase'
import type { PlanFood } from './generatePlan'

/** Alimentos candidatos: los propios y los que se registraron en comidas, sin los evitados del perfil (spec 025). */
export async function fetchCandidateFoods(): Promise<PlanFood[]> {
  const [own, recent, avoided] = await Promise.all([
    supabase.from('foods').select('id').eq('origin', 'own').limit(300),
    supabase
      .from('meal_entries')
      .select('food_id')
      .not('food_id', 'is', null)
      .order('log_date', { ascending: false })
      .limit(300),
    supabase.from('athlete_item_preferences').select('food_id').eq('kind', 'food_avoided'),
  ])
  for (const result of [own, recent, avoided]) if (result.error) throw result.error
  const excluded = new Set((avoided.data ?? []).map((r) => r.food_id as string))
  const ids = [
    ...new Set([
      ...(own.data ?? []).map((r) => r.id as string),
      ...(recent.data ?? []).map((r) => r.food_id as string),
    ]),
  ].filter((id) => !excluded.has(id))
  if (ids.length === 0) return []
  const { data, error } = await supabase
    .from('foods')
    .select('id, name, reference_basis, energy_kcal, protein_g, carbs_g, fat_g')
    .in('id', ids.slice(0, 200))
  if (error) throw error
  return (data ?? [])
    .filter(
      (f) =>
        f.energy_kcal !== null && f.protein_g !== null && f.carbs_g !== null && f.fat_g !== null,
    )
    .map((f) => ({
      id: f.id as string,
      name: f.name as string,
      basis: f.reference_basis as PlanFood['basis'],
      kcal: Number(f.energy_kcal),
      protein: Number(f.protein_g),
      carbs: Number(f.carbs_g),
      fat: Number(f.fat_g),
    }))
}

export interface SavedItem {
  food_name: string
  reference_basis: string
  quantity: number
  meal_slot: number
  meal_label: string
  position: number
}

/** Los ítems confirmados de los planes entre dos días. */
export async function fetchPlanItems(from: string, to: string): Promise<SavedItem[]> {
  const { data, error } = await supabase
    .from('meal_plan_items')
    .select(
      'food_name, reference_basis, quantity, meal_slot, meal_label, position, meal_plans!inner(plan_date)',
    )
    .gte('meal_plans.plan_date', from)
    .lte('meal_plans.plan_date', to)
    .order('meal_slot')
    .order('position')
    .limit(1000)
  if (error) throw error
  return (data ?? []) as unknown as SavedItem[]
}

const message = (error: unknown): string | null =>
  /session_expired/i.test((error as { message?: string } | null)?.message ?? '')
    ? es.auth.sessionExpired
    : es.mealPlan.errors.generic

export function savePlan(
  date: string,
  dayType: string,
  meals: Array<{ label: string; items: Array<{ food_id: string; quantity: number }> }>,
  target: unknown,
  requestId: string,
): Promise<void> {
  return saveRemotely(async () => {
    const { error } = await supabase.rpc('save_meal_plan', {
      plan_date: date,
      day_type: dayType,
      meals,
      target,
      request_id: requestId,
    })
    if (error) throw error
  }, message)
}

export function deletePlan(date: string): Promise<void> {
  return saveRemotely(async () => {
    const { error } = await supabase.rpc('delete_meal_plan', { plan_date: date })
    if (error) throw error
  }, message)
}
