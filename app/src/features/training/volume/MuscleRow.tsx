import { es } from '../../../copy/es'
import { formatPercent, formatSets } from './format'
import type { MuscleGroup } from './muscleGroups'
import { bandOf, exceedsSessionLimit, trendOf, type Comparison, type GroupWeek } from './volume'

const t = es.volume

interface MuscleRowProps {
  week: GroupWeek
  comparison: Comparison
  /** ¿Es la semana en curso? Entonces no se compara como una semana cerrada. */
  inProgress: boolean
  selected: boolean
  onSelect: (group: MuscleGroup) => void
}

function comparisonText(week: GroupWeek, comparison: Comparison): string {
  const average = comparison.average[week.group] ?? 0
  const { trend, change } = trendOf(week.weighted, average)
  const base = formatSets(average)
  if (change === null) return trend === 'similar' ? t.compare.similar(base) : t.compare.noBase
  if (trend === 'similar') return t.compare.similar(base)
  const text = trend === 'up' ? t.compare.up : t.compare.down
  return text(formatPercent(change), base)
}

/** Un grupo muscular de la semana: los números en texto (la barra es solo un apoyo) y su lectura neutral. */
export function MuscleRow({ week, comparison, inProgress, selected, onSelect }: MuscleRowProps) {
  const name = t.groups[week.group]
  const band = bandOf(week.weighted)
  const showCompare = !inProgress && comparison.status === 'ok'
  return (
    <li className="card-inset flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="font-semibold">{name}</h3>
        <span className="font-semibold">
          {week.weighted === 0 ? t.row.zero : t.row.weighted(formatSets(week.weighted))}
        </span>
      </div>
      <p className="text-sm text-muted">
        {t.row.direct(week.direct)} · {t.row.indirect(week.indirect)}
        {week.days > 0 ? ` · ${t.row.frequency(week.days, week.directDays)}` : ''}
      </p>
      {week.perSession !== null ? (
        <p className="text-sm text-muted">{t.row.perSession(formatSets(week.perSession))}</p>
      ) : null}
      <p className="text-sm">{t.bands[band]}</p>
      {exceedsSessionLimit(week.perSession) ? <p className="text-sm">{t.sessionWarning}</p> : null}
      {showCompare ? (
        <p className="text-sm">
          {comparisonText(week, comparison)} {t.compare.suggestion}
        </p>
      ) : null}
      <div>
        <button
          type="button"
          className="btn-secondary"
          aria-pressed={selected}
          aria-label={`${selected ? t.row.chartOpen : t.row.chart}: ${name}`}
          onClick={() => onSelect(week.group)}
        >
          {selected ? t.row.chartOpen : t.row.chart}
        </button>
      </div>
    </li>
  )
}
