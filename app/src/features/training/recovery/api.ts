import { es } from '../../../copy/es'
import { saveRemotely } from '../../../lib/mutation'
import { supabase } from '../../../lib/supabase'
import type { StoredCheck } from './checks'

const COLUMNS =
  'session_id, pre_sleep, pre_energy, pre_fatigue, pre_stress, pre_aches, pre_note, post_performance, post_difficulty, post_completed, post_note'

export async function fetchCheck(sessionId: string): Promise<StoredCheck | null> {
  const { data, error } = await supabase
    .from('session_checks')
    .select(COLUMNS)
    .eq('session_id', sessionId)
    .maybeSingle()
  if (error) throw error
  return (data as unknown as StoredCheck | null) ?? null
}

export interface DatedCheck extends StoredCheck {
  session_date: string
}

/** Los chequeos de las sesiones desde un día, con la fecha de su sesión. */
export async function fetchChecksSince(from: string): Promise<DatedCheck[]> {
  const { data, error } = await supabase
    .from('session_checks')
    .select(`${COLUMNS}, workout_sessions!inner(session_date)`)
    .gte('workout_sessions.session_date', from)
    .limit(1000)
  if (error) throw error
  return (
    (data ?? []) as unknown as Array<StoredCheck & { workout_sessions: { session_date: string } }>
  ).map(({ workout_sessions, ...rest }) => ({
    ...rest,
    session_date: workout_sessions.session_date,
  }))
}

export interface StrengthExercise {
  exerciseId: string
  sessionId: string
  date: string
  volume: number
}

/** El volumen (peso × repeticiones) de cada ejercicio con carga en las sesiones realizadas desde un día. */
export async function fetchStrengthVolumes(from: string): Promise<StrengthExercise[]> {
  const { data, error } = await supabase
    .from('session_exercises')
    .select(
      'exercise_id, session_id, workout_sessions!inner(session_date, status), session_sets(reps, weight_kg)',
    )
    .eq('workout_sessions.status', 'completed')
    .eq('measurement_type', 'reps_weight')
    .gte('workout_sessions.session_date', from)
    .not('exercise_id', 'is', null)
    .limit(5000)
  if (error) throw error
  type Row = {
    exercise_id: string
    session_id: string
    workout_sessions: { session_date: string }
    session_sets: Array<{ reps: number | null; weight_kg: number | null }>
  }
  return ((data ?? []) as unknown as Row[]).map((row) => ({
    exerciseId: row.exercise_id,
    sessionId: row.session_id,
    date: row.workout_sessions.session_date,
    volume: row.session_sets.reduce((sum, s) => sum + (s.reps ?? 0) * Number(s.weight_kg ?? 0), 0),
  }))
}

function checkErrorMessage(error: unknown): string | null {
  const message = (error as { message?: string } | null)?.message ?? ''
  if (/session_expired/i.test(message)) return es.auth.sessionExpired
  const match = /invalid_check:([a-z_]+):/.exec(message)
  if (match) {
    const reasons = es.recovery.errors as Record<string, string | undefined>
    return reasons[match[1]!] ?? es.recovery.errors.generic
  }
  return null
}

/** Guarda un chequeo (previo, posterior o ambos); no se da por guardado hasta que el servidor confirma. */
export function saveCheck(
  sessionId: string,
  pre: unknown,
  post: unknown,
  requestId: string,
): Promise<void> {
  return saveRemotely(async () => {
    const { error } = await supabase.rpc('save_session_check', {
      session_id: sessionId,
      pre: pre ?? null,
      post: post ?? null,
      request_id: requestId,
    })
    if (error) throw error
  }, checkErrorMessage)
}
