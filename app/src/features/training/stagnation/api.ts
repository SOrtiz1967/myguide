import { es } from '../../../copy/es'
import { saveRemotely } from '../../../lib/mutation'
import { supabase } from '../../../lib/supabase'

export type PeriodKind = 'deload' | 'pause'

export interface StoredPeriod {
  id: string
  kind: PeriodKind
  start_date: string
  end_date: string
  note: string | null
}

export interface StoredDismissal {
  exercise_id: string
  session_count: number
}

/** Los períodos de descarga o pausa de la persona, del más reciente al más antiguo. */
export async function fetchPeriods(): Promise<StoredPeriod[]> {
  const { data, error } = await supabase
    .from('training_periods')
    .select('id, kind, start_date, end_date, note')
    .order('start_date', { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as StoredPeriod[]
}

export async function fetchDismissals(): Promise<StoredDismissal[]> {
  const { data, error } = await supabase
    .from('stagnation_dismissals')
    .select('exercise_id, session_count')
    .not('exercise_id', 'is', null)
  if (error) throw error
  return (data ?? []) as unknown as StoredDismissal[]
}

/** Los ejercicios (distintos) con alguna sesión realizada desde un día. */
export async function fetchRecentExerciseIds(from: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('session_exercises')
    .select('exercise_id, workout_sessions!inner(status, session_date)')
    .eq('workout_sessions.status', 'completed')
    .gte('workout_sessions.session_date', from)
    .not('exercise_id', 'is', null)
    .limit(2000)
  if (error) throw error
  return [...new Set((data ?? []).map((row) => row.exercise_id as string))]
}

/** Minutos de sueño por día entre dos fechas (spec 007). */
export async function fetchSleepBetween(
  from: string,
  to: string,
): Promise<Array<{ date: string; minutes: number }>> {
  const { data, error } = await supabase
    .from('daily_activity')
    .select('activity_date, value')
    .eq('kind', 'sleep')
    .gte('activity_date', from)
    .lte('activity_date', to)
  if (error) throw error
  return (data ?? []).map((row) => ({
    date: row.activity_date as string,
    minutes: Number(row.value),
  }))
}

function periodErrorMessage(error: unknown): string | null {
  const message = (error as { message?: string } | null)?.message ?? ''
  if (/session_expired/i.test(message)) return es.auth.sessionExpired
  const match = /invalid_period:([a-z_]+):/.exec(message)
  if (match) {
    const reasons = es.stagnation.periods.errors as Record<string, string | undefined>
    return reasons[match[1]!] ?? es.stagnation.periods.errors.generic
  }
  return null
}

/** Marca un período; no se da por guardado hasta que el servidor confirma. Idempotente por `requestId`. */
export function savePeriod(
  period: { kind: PeriodKind; start: string; end: string; note: string },
  requestId: string,
): Promise<void> {
  return saveRemotely(async () => {
    const { error } = await supabase.rpc('save_training_period', {
      kind: period.kind,
      start_date: period.start,
      end_date: period.end,
      note: period.note.trim() === '' ? null : period.note,
      request_id: requestId,
    })
    if (error) throw error
  }, periodErrorMessage)
}

export function deletePeriod(id: string): Promise<void> {
  return saveRemotely(async () => {
    const { error } = await supabase.rpc('delete_training_period', { id })
    if (error) throw error
  }, periodErrorMessage)
}

/** Descarta el aviso de un ejercicio; reaparece tras 3 sesiones más sin mejora. */
export function dismissStagnation(
  exerciseId: string,
  sessionCount: number,
  requestId: string,
): Promise<void> {
  return saveRemotely(async () => {
    const { error } = await supabase.rpc('dismiss_stagnation', {
      exercise_id: exerciseId,
      session_count: sessionCount,
      request_id: requestId,
    })
    if (error) throw error
  }, periodErrorMessage)
}
