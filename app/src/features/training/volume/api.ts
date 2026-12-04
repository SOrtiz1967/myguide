import { supabase } from '../../../lib/supabase'
import type { VolumeRow, WeekInfo } from './volume'

/** Series por semana y músculo de las sesiones realizadas entre dos días (máximo 52 semanas). */
export async function fetchMuscleVolume(from: string, to: string): Promise<VolumeRow[]> {
  const { data, error } = await supabase.rpc('muscle_volume', { from_date: from, to_date: to })
  if (error) throw error
  return (data ?? []) as unknown as VolumeRow[]
}

/** Las semanas con sesiones realizadas: distingue «0 series» de «sin datos». */
export async function fetchVolumeWeeks(from: string, to: string): Promise<WeekInfo[]> {
  const { data, error } = await supabase.rpc('muscle_volume_weeks', {
    from_date: from,
    to_date: to,
  })
  if (error) throw error
  return (data ?? []) as unknown as WeekInfo[]
}
