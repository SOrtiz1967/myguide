import { supabase } from '../../../lib/supabase'
import type { AdherenceWeek } from './adherence'

export async function fetchAdherenceWeeks(from: string, to: string): Promise<AdherenceWeek[]> {
  const { data, error } = await supabase.rpc('adherence_weeks', { from_date: from, to_date: to })
  if (error) throw error
  return (data ?? []) as unknown as AdherenceWeek[]
}
