import { es } from '../../../copy/es'
import { formatDuration, formatWeight } from '../trainingText'
import { e1rmMargin, roundToHalf } from './estimate1rm'
import type { RecordEvent } from './recordTypes'

const t = es.records

const decimal = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 })
const kg = (value: number) => decimal.format(value)
const percent = new Intl.NumberFormat('es-AR', { style: 'percent', maximumFractionDigits: 0 })

/** El valor de un récord en palabras: «27,5 kg × 10», «1RM estimado ≈ 36,5 kg (estimación, ±8 %)», etc. */
export function describeRecord(event: RecordEvent): string {
  switch (event.type) {
    case 'max_weight':
      return t.value.weightReps(kg(event.weightKg ?? event.value), event.reps ?? 1)
    case 'reps_at_weight':
      return t.value.repsAtWeight(
        event.reps ?? event.value,
        event.weightKg === null ? null : kg(event.weightKg),
      )
    case 'best_set_volume':
    case 'best_session_volume':
      return t.value.volume(kg(event.value))
    case 'best_e1rm':
      return t.e1rm.estimate(
        kg(roundToHalf(event.value)),
        percent.format(e1rmMargin(event.reps ?? 10)),
      )
    case 'best_in_range':
      return t.value.range(event.repRange ?? '', kg(event.weightKg ?? event.value), event.reps ?? 1)
    case 'best_duration':
      return formatDuration(event.value)
    case 'best_distance':
      return `${kg(event.value)} km`
  }
}

/** El título del tipo; los de rango o peso lo incluyen. */
export function lineTitle(event: RecordEvent): string {
  return t.types[event.type]
}

export { formatWeight }
