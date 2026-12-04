import { useState } from 'react'
import { Link } from 'react-router'
import { EmptyState } from '../../../components/EmptyState'
import { ErrorState } from '../../../components/ErrorState'
import { LoadingState } from '../../../components/LoadingState'
import { PageHeader } from '../../../components/PageHeader'
import { es } from '../../../copy/es'
import { isNetworkError } from '../../../lib/errors'
import { formatDate } from '../../../lib/format'
import { useToday } from '../../meals/useToday'
import { weekStart } from '../progress/activity'
import { MuscleRow } from './MuscleRow'
import { VolumeChart } from './VolumeChart'
import type { MuscleGroup } from './muscleGroups'
import { useVolume } from './useVolume'
import { compareWith, fullBodySets } from './volume'

const t = es.volume

/** Series por grupo muscular y semana (spec 031). Informa el dato; no dice cuántas series «hacen falta». */
export function VolumePage() {
  const today = useToday()
  const current = weekStart(today)
  const query = useVolume(today, current)
  const [picked, setPicked] = useState<string | null>(null)
  const [group, setGroup] = useState<MuscleGroup>('chest')

  const data = query.data
  const weeks = data?.weeks ?? []
  const selectedStart = picked ?? weeks[weeks.length - 1]?.weekStart ?? null
  const week = weeks.find((w) => w.weekStart === selectedStart) ?? null
  const comparison = week ? compareWith(weeks, week.weekStart) : null
  const visible =
    week && week.sessions > 0 ? week.groups.filter((g) => g.weighted > 0 || g.direct > 0) : []
  const hidden =
    week && week.sessions > 0 ? week.groups.filter((g) => !(g.weighted > 0 || g.direct > 0)) : []

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link to="/entrenamiento" className="inline-flex min-h-11 items-center underline">
          {t.back}
        </Link>
      </div>
      <PageHeader title={t.title} subtitle={t.intro} />

      {query.isPending ? <LoadingState /> : null}
      {query.isError ? (
        <ErrorState
          message={isNetworkError(query.error) ? t.offline : t.loadError}
          onRetry={() => void query.refetch()}
        />
      ) : null}
      {query.isSuccess && data && data.rows.length === 0 && weeks.every((w) => w.sessions === 0) ? (
        <EmptyState title={t.empty} description={t.emptyBody} />
      ) : null}

      {query.isSuccess &&
      week &&
      comparison &&
      !(data && data.rows.length === 0 && weeks.every((w) => w.sessions === 0)) ? (
        <>
          <div className="flex flex-col gap-1">
            <label htmlFor="volume-week" className="text-sm font-medium">
              {t.weekLabel}
            </label>
            <select
              id="volume-week"
              className="min-h-11 control px-3 py-2"
              value={week.weekStart}
              onChange={(event) => setPicked(event.target.value)}
            >
              {[...weeks].reverse().map((w) => (
                <option key={w.weekStart} value={w.weekStart}>
                  {t.weekOption(formatDate(w.weekStart), formatDate(w.weekEnd), w.inProgress)}
                </option>
              ))}
            </select>
          </div>

          {week.inProgress ? <p className="card-inset px-4 py-3 text-sm">{t.inProgress}</p> : null}
          {!week.inProgress && comparison.status === 'insufficient' ? (
            <p className="card-inset px-4 py-3 text-sm">{t.compare.insufficient}</p>
          ) : null}
          {!week.inProgress && comparison.status === 'ok' ? (
            <p className="text-sm text-muted">
              {t.compare.title}. {t.compare.basis(comparison.weeksUsed)}
            </p>
          ) : null}

          {week.sessions === 0 ? (
            <p role="status" className="card-inset px-4 py-3">
              {t.noData}
            </p>
          ) : null}

          <ul aria-label={t.title} className="flex flex-col gap-2">
            {visible.map((g) => (
              <MuscleRow
                key={g.group}
                week={g}
                comparison={comparison}
                inProgress={week.inProgress}
                selected={group === g.group}
                onSelect={setGroup}
              />
            ))}
          </ul>
          {week.sessions > 0 && visible.length === 0 ? (
            <p role="status" className="card-inset px-4 py-3">
              {t.bands.none}
            </p>
          ) : null}
          {hidden.length > 0 && visible.length > 0 ? (
            <p className="text-sm text-muted">
              {t.bands.none} {hidden.map((g) => t.groups[g.group]).join(', ')}.
            </p>
          ) : null}

          {week.setsWithoutMuscle > 0 ? (
            <p className="text-sm">{t.withoutMuscle(week.setsWithoutMuscle)}</p>
          ) : null}
          {data && fullBodySets(data.rows, week.weekStart) > 0 ? (
            <p className="text-sm">{t.fullBody(fullBodySets(data.rows, week.weekStart))}</p>
          ) : null}
          {week.lightSets > 0 ? <p className="text-sm">{t.lightNote(week.lightSets)}</p> : null}

          <VolumeChart weeks={weeks} group={group} />

          <div className="flex flex-col gap-2 text-sm text-muted">
            <p>{t.rule}</p>
            <p>{t.warmupNote}</p>
            <p>{t.guide}</p>
          </div>
        </>
      ) : null}
    </div>
  )
}
