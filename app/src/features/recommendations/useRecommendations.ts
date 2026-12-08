import { useQuery } from '@tanstack/react-query'
import { es } from '../../copy/es'
import { useMacroGoal } from '../goals/useMacroGoal'
import { useToday } from '../meals/useToday'
import { addDaysTo } from '../measures/weightSeries'
import { summarize } from '../training/adherence/adherence'
import { fetchAdherenceWeeks } from '../training/adherence/api'
import { weekStart } from '../training/progress/activity'
import { useRecovery } from '../training/recovery/useRecovery'
import { useStagnationList } from '../training/stagnation/useStagnation'
import { useVolume } from '../training/volume/useVolume'
import { VERY_LOW } from '../training/volume/volume'
import { fetchNutritionDays } from '../trends/api'
import { recommend, type Recommendation } from './rules'

const MAIN_GROUPS = ['chest', 'back', 'quadriceps', 'hamstrings', 'shoulders']

export function useRecommendations(): {
  isPending: boolean
  isError: boolean
  all: Recommendation[]
} {
  const today = useToday()
  const current = weekStart(today)
  const stagnation = useStagnationList()
  const volume = useVolume(today, current)
  const recovery = useRecovery()
  const adherence = useQuery({
    queryKey: ['training', 'adherence', 'recommend', current],
    queryFn: () => fetchAdherenceWeeks(addDaysTo(current, -28), today),
  })
  const nutrition = useQuery({
    queryKey: ['trends', 'nutrition', 'recommend', today],
    queryFn: () => fetchNutritionDays(addDaysTo(today, -14), addDaysTo(today, -1)),
  })
  const macros = useMacroGoal()

  const queries = [volume, recovery, adherence, nutrition]
  const isError = stagnation.isError || queries.some((q) => q.isError)
  const isPending = !isError && (stagnation.isPending || queries.some((q) => q.isPending))
  if (isPending || isError) return { isPending, isError, all: [] }

  const closed = (volume.data?.weeks ?? []).filter((w) => !w.inProgress && w.sessions > 0)
  const last = closed.at(-1)
  const summary = summarize(adherence.data ?? [], current)
  const proteinDays = (nutrition.data ?? []).filter((d) => d.protein_count > 0)
  const min = macros?.protein_g?.min ?? null

  return {
    isPending: false,
    isError: false,
    all: recommend({
      exercises: stagnation.evaluations.flatMap((e) =>
        (e.result.status === 'stagnant' && !e.dismissed) || e.result.status === 'progressing'
          ? [
              {
                name: e.name,
                status: e.result.status,
                sessions: e.result.tramo.length,
                totalSessions: e.totalSessions,
              },
            ]
          : [],
      ),
      lowVolume: last
        ? last.groups
            .filter((g) => MAIN_GROUPS.includes(g.group) && g.weighted < VERY_LOW)
            .map((g) => ({
              group: es.volume.groups[g.group].toLowerCase(),
              weighted: g.weighted,
              weeksWithSessions: closed.length,
            }))
        : [],
      adherence:
        summary.enough && summary.percent !== null
          ? { percent: summary.percent, weeks: summary.closedWeeks, sessions: summary.planned }
          : null,
      signal: recovery.data?.signal
        ? { checks: recovery.data.signal.checks, days: recovery.data.signal.spanDays }
        : null,
      protein:
        min !== null && proteinDays.length > 0
          ? {
              average:
                proteinDays.reduce((s, d) => s + Number(d.protein_g), 0) / proteinDays.length,
              min,
              days: proteinDays.length,
            }
          : null,
    }),
  }
}
