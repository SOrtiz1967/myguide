import { supabase } from '../../../lib/supabase'
import { toEvent, type RecordEvent, type RecordRow } from './recordTypes'

/** Los eventos de récord de un ejercicio, en orden cronológico. Se calculan en el servidor sobre las series realizadas. */
export async function fetchRecords(exerciseId: string): Promise<RecordEvent[]> {
  const { data, error } = await supabase.rpc('exercise_records', { exercise_id: exerciseId })
  if (error) throw error
  return ((data ?? []) as unknown as RecordRow[])
    .map(toEvent)
    .filter((event): event is RecordEvent => event !== null)
}
