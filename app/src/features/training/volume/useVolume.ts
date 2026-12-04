import { useQuery } from '@tanstack/react-query'
import { addDaysTo } from '../../measures/weightSeries'
import { fetchMuscleVolume, fetchVolumeWeeks } from './api'
import { summarizeWeeks, VOLUME_WEEKS, type VolumeRow, type WeekSummary } from './volume'

export const volumeKey = ['training', 'volume'] as const

export interface VolumeData {
  weeks: WeekSummary[]
  rows: VolumeRow[]
}

/** El volumen por grupo muscular de las últimas semanas. Se calcula en el momento: nada se guarda. */
export function useVolume(today: string, weekStart: string) {
  const from = addDaysTo(weekStart, -7 * (VOLUME_WEEKS - 1))
  return useQuery({
    queryKey: [...volumeKey, from, today],
    queryFn: async (): Promise<VolumeData> => {
      const [rows, weeks] = await Promise.all([
        fetchMuscleVolume(from, today),
        fetchVolumeWeeks(from, today),
      ])
      return { rows, weeks: summarizeWeeks(rows, weeks, today) }
    },
  })
}
