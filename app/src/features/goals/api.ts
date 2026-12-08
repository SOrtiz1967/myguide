import { es } from '../../copy/es'
import { saveRemotely } from '../../lib/mutation'
import { supabase } from '../../lib/supabase'
import { detectDeviceTimezone } from '../../lib/timezone'
import type { GoalChange } from './goalHistory'
import type { MacroGoalChange } from './macroGoal'

/** Tope defensivo de la consulta: el historial real son unas pocas filas por año. */
const HISTORY_LIMIT = 1000

/** Todos los cambios del objetivo de la cuenta (RLS deja solo los propios), del más nuevo al más viejo. */
export async function fetchGoalHistory(): Promise<GoalChange[]> {
  const { data, error } = await supabase
    .from('energy_goals')
    .select('effective_from, kcal, created_at')
    .order('created_at', { ascending: false })
    .limit(HISTORY_LIMIT)
  if (error) throw error
  return (data ?? []) as GoalChange[]
}

export interface SavedGoal {
  effective_from: string
  kcal: number | null
}

/** Mensajes seguros para los errores conocidos del servidor; nunca se muestra su texto crudo. */
function goalErrorMessage(error: unknown): string | null {
  const message = (error as { message?: string } | null)?.message ?? ''
  if (/session_expired/i.test(message)) return es.auth.sessionExpired
  if (/invalid_goal:out_of_range/i.test(message)) return es.goal.validation.range
  return null
}

/**
 * Fija, cambia o quita (`kcal = null`) el objetivo. El servidor decide desde qué día rige y es
 * idempotente por `requestId`: reintentar con el mismo identificador no agrega otro cambio.
 */
export async function saveGoal(kcal: number | null, requestId: string): Promise<SavedGoal> {
  return saveRemotely(async () => {
    const { data, error } = await supabase.rpc('set_energy_goal', {
      kcal,
      request_id: requestId,
      client_timezone: detectDeviceTimezone(),
    })
    if (error) throw error
    return data as unknown as SavedGoal
  }, goalErrorMessage)
}

const MACRO_COLUMNS =
  'effective_from, protein_min_g, protein_max_g, fat_min_g, fat_max_g, carbs_min_g, carbs_max_g, method, inputs, created_at'

/** Todos los cambios del objetivo de macros de la cuenta (RLS deja solo los propios), del más nuevo al más viejo. */
export async function fetchMacroGoalHistory(): Promise<MacroGoalChange[]> {
  const { data, error } = await supabase
    .from('macro_goals')
    .select(MACRO_COLUMNS)
    .order('created_at', { ascending: false })
    .limit(HISTORY_LIMIT)
  if (error) throw error
  return (data ?? []) as unknown as MacroGoalChange[]
}

export interface MacroGoalInput {
  protein: { min: number; max: number }
  fat: { min: number; max: number }
  carbs: { min: number; max: number }
  method: 'formula_015' | 'manual'
  inputs: Record<string, unknown>
}

function macroErrorMessage(error: unknown): string | null {
  const message = (error as { message?: string } | null)?.message ?? ''
  if (/session_expired/i.test(message)) return es.auth.sessionExpired
  const match = /invalid_macro_goal:([a-z_]+):([a-z_]+)/.exec(message)
  if (match) {
    const reasons = es.plan.macros.errors as Record<string, string | undefined>
    return reasons[match[1]!] ?? reasons.generic ?? null
  }
  return null
}

/**
 * Fija el objetivo de macros (o lo quita con `null`). El servidor decide desde qué día rige y es idempotente por
 * `requestId`: reintentar con el mismo identificador no agrega otro cambio.
 */
export async function saveMacroGoal(
  input: MacroGoalInput | null,
  requestId: string,
): Promise<void> {
  return saveRemotely(async () => {
    const { error } = await supabase.rpc('set_macro_goal', {
      protein_min_g: input?.protein.min ?? null,
      protein_max_g: input?.protein.max ?? null,
      fat_min_g: input?.fat.min ?? null,
      fat_max_g: input?.fat.max ?? null,
      carbs_min_g: input?.carbs.min ?? null,
      carbs_max_g: input?.carbs.max ?? null,
      method: input?.method ?? 'manual',
      inputs: input?.inputs ?? {},
      request_id: requestId,
      client_timezone: detectDeviceTimezone(),
    })
    if (error) throw error
  }, macroErrorMessage)
}
