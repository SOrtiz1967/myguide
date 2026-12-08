import { es } from '../../../copy/es'
import { formatDuration } from '../trainingText'
import type { Suggestion } from './suggestNext'

const t = es.training.progression
const kg = (value: number) => String(Math.round(value * 100) / 100).replace('.', ',')

/** El texto neutral de la sugerencia: «Puedes intentar…», nunca una orden. */
export function suggestionText(s: Suggestion): string {
  switch (s.status) {
    case 'insufficient':
      return t.insufficient
    case 'off':
      return t.off
    case 'raise_weight':
      return t.raise(kg(s.weightKg!), s.targetReps!)
    case 'reduce_option':
      return t.belowMinTwice(kg(s.weightKg!), kg(s.altWeightKg!))
    case 'range_top':
      return t.rangeTop(s.targetReps!)
    case 'beat_previous': {
      const parts = [
        s.beat?.distance_km ? `${kg(s.beat.distance_km)} km` : null,
        s.beat?.duration_s ? formatDuration(s.beat.duration_s) : null,
      ].filter(Boolean)
      return t.beat(parts.join(' · '))
    }
    case 'maintain':
      if (s.reason === 'effort_high') return t.effortHigh(kg(s.weightKg!))
      if (s.reason === 'below_min_once') return t.belowMinOnce(kg(s.weightKg!), s.targetReps!)
      return s.weightKg === null
        ? t.maintainBody(s.targetReps!)
        : t.raiseReps(kg(s.weightKg), s.targetReps!)
  }
}
