import { useQuery } from '@tanstack/react-query'
import { addDays } from '../meals/meals'
import { useToday } from '../meals/useToday'
import { fetchNutritionDays, fetchWeights } from '../trends/api'
import type { GoalType } from '../profile/api'
import { MIN_WEEKS, reviewGoal, type ReviewResult } from './reviewGoal'

/** La revisión del objetivo con lo registrado en las últimas 6 semanas. Solo lee; no cambia nada. */
export function useGoalReview(goal: GoalType | null): {
  isPending: boolean
  isError: boolean
  result: ReviewResult | null
} {
  const today = useToday()
  const from = addDays(today, -MIN_WEEKS * 7)
  const to = addDays(today, -1)
  const weights = useQuery({
    queryKey: ['plan', 'review', 'weights', from, to],
    queryFn: () => fetchWeights(from, to),
  })
  const nutrition = useQuery({
    queryKey: ['plan', 'review', 'nutrition', from, to],
    queryFn: () => fetchNutritionDays(from, to),
  })
  if (!goal) return { isPending: false, isError: false, result: null }
  if (weights.isPending || nutrition.isPending)
    return { isPending: true, isError: false, result: null }
  if (weights.isError || nutrition.isError || !weights.data || !nutrition.data) {
    return { isPending: false, isError: true, result: null }
  }
  return {
    isPending: false,
    isError: false,
    result: reviewGoal({
      goal,
      today,
      weights: weights.data,
      foodDays: nutrition.data.filter((day) => day.entries > 0).map((day) => day.log_date),
    }),
  }
}
