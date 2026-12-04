import { useQuery } from '@tanstack/react-query'
import { addDaysTo } from '../../measures/weightSeries'
import { useToday } from '../../meals/useToday'
import { fetchSleepBetween } from '../stagnation/api'
import { fetchChecksSince, fetchStrengthVolumes } from './api'
import { findPatterns, type Pattern, type PatternSession } from './findPatterns'
import { performanceIndices } from './performanceIndex'
import { persistentSignal, type PersistentSignal } from './persistentSignal'

/** Semanas de historia que se leen (los índices necesitan 4 sesiones previas por ejercicio). */
const HISTORY_WEEKS = 28
/** Solo las sesiones de las últimas semanas entran en los patrones. */
const PATTERN_WEEKS = 16

export interface Recovery {
  patterns: Pattern[]
  signal: PersistentSignal | null
  /** Sesiones con índice dentro del período de los patrones. */
  comparable: number
}

export function useRecovery() {
  const today = useToday()
  const from = addDaysTo(today, -7 * HISTORY_WEEKS)
  return useQuery({
    queryKey: ['training', 'recovery', from, today],
    queryFn: async (): Promise<Recovery> => {
      const [volumes, checks, sleep] = await Promise.all([
        fetchStrengthVolumes(from),
        fetchChecksSince(from),
        fetchSleepBetween(from, today),
      ])
      const patternFrom = addDaysTo(today, -7 * PATTERN_WEEKS)
      const sleepByDate = new Map(sleep.map((s) => [s.date, s.minutes]))
      const checkByDate = new Map(checks.map((c) => [c.session_date, c]))
      const sessions: PatternSession[] = performanceIndices(volumes)
        .filter((s) => s.date >= patternFrom)
        .map((s) => ({
          date: s.date,
          index: s.index,
          sleepMinutes: sleepByDate.get(s.date) ?? null,
          fatigue: checkByDate.get(s.date)?.pre_fatigue ?? null,
        }))
      return {
        patterns: findPatterns(sessions),
        signal: persistentSignal(
          checks.map((c) => ({
            date: c.session_date,
            fatigue: c.pre_fatigue,
            energy: c.pre_energy,
          })),
        ),
        comparable: sessions.filter((s) => s.index !== null).length,
      }
    },
  })
}
