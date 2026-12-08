import { es } from '../../../copy/es'
import { formatDate } from '../../../lib/format'
import { formatSets } from './format'
import type { MuscleGroup } from './muscleGroups'
import type { WeekSummary } from './volume'

const t = es.volume

/**
 * Series ponderadas de un grupo por semana. Cada fila dice su valor en texto, así la barra es un apoyo visual y no hace
 * falta otra tabla; una semana sin sesiones dice «sin sesiones» (no 0 series) y la en curso se indica.
 */
export function VolumeChart({
  weeks,
  group,
}: {
  weeks: readonly WeekSummary[]
  group: MuscleGroup
}) {
  const values = weeks.map((week) => week.groups.find((g) => g.group === group)?.weighted ?? 0)
  const max = Math.max(1, ...values)
  const name = t.groups[group]
  return (
    <section aria-label={t.chart.title(name)} className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{t.chart.title(name)}</h2>
      <ul aria-label={t.chart.label} className="flex flex-col gap-2">
        {[...weeks].reverse().map((week, index) => {
          const value = values[weeks.length - 1 - index]!
          return (
            <li key={week.weekStart} className="card-inset flex flex-col gap-2 px-4 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="break-words">
                  {t.chart.week(formatDate(week.weekStart), formatDate(week.weekEnd))}
                  {week.inProgress ? t.chart.current : ''}
                </span>
                <span className="font-semibold">
                  {week.sessions === 0 ? t.chart.noSessions : t.chart.sets(formatSets(value))}
                </span>
              </div>
              <div aria-hidden="true" className="h-2 rounded-full bg-surface-3">
                <div
                  className={`h-2 rounded-full ${week.inProgress ? 'bg-mark/60' : 'bg-mark'}`}
                  style={{ width: `${(value / max) * 100}%` }}
                />
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
