import { es } from '../../../copy/es'
import { saveRemotely } from '../../../lib/mutation'
import { supabase } from '../../../lib/supabase'
import type { ProgressionSetting } from './defaults'

export interface StoredSetting {
  rep_min: number
  rep_max: number
  increment_kg: number
  enabled: boolean
}

/** El criterio propio de un ejercicio, o `null` si la persona no definió uno (entonces rigen los valores por defecto). */
export async function fetchProgressionSetting(
  exerciseId: string,
): Promise<ProgressionSetting | null> {
  const { data, error } = await supabase
    .from('exercise_progression_settings')
    .select('rep_min, rep_max, increment_kg, enabled')
    .eq('exercise_id', exerciseId)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const row = data as unknown as StoredSetting
  return {
    repMin: row.rep_min,
    repMax: row.rep_max,
    incrementKg: Number(row.increment_kg),
    enabled: row.enabled,
  }
}

function progressionErrorMessage(error: unknown): string | null {
  const message = (error as { message?: string } | null)?.message ?? ''
  if (/session_expired/i.test(message)) return es.auth.sessionExpired
  const match = /invalid_progression:([a-z_]+):([a-z_]+)/.exec(message)
  if (match) {
    const reasons = es.training.progression.errors as Record<string, string | undefined>
    return reasons[match[1]!] ?? reasons.generic ?? null
  }
  return null
}

/** Guarda el criterio; no se da por guardado hasta que el servidor lo confirma. Idempotente por `requestId`. */
export function saveProgressionSetting(
  exerciseId: string,
  setting: ProgressionSetting,
  requestId: string,
): Promise<void> {
  return saveRemotely(async () => {
    const { error } = await supabase.rpc('save_progression_setting', {
      exercise_id: exerciseId,
      rep_min: setting.repMin,
      rep_max: setting.repMax,
      increment_kg: setting.incrementKg,
      enabled: setting.enabled,
      request_id: requestId,
    })
    if (error) throw error
  }, progressionErrorMessage)
}
