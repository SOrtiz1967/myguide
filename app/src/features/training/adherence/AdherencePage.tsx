import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { ErrorState } from '../../../components/ErrorState'
import { LoadingState } from '../../../components/LoadingState'
import { PageHeader } from '../../../components/PageHeader'
import { es } from '../../../copy/es'
import { isNetworkError } from '../../../lib/errors'
import { formatDate } from '../../../lib/format'
import { useToday } from '../../meals/useToday'
import { addDaysTo } from '../../measures/weightSeries'
import { weekStart } from '../progress/activity'
import { PERIOD_WEEKS, summarize, type AdherenceWeek } from './adherence'
import { fetchAdherenceWeeks } from './api'

const t = es.adherence
const decimal = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 })

function rowText(week: AdherenceWeek): string {
  if (week.paused_days === 7) return t.paused
  if (week.planned > 0) return t.row(week.completed, week.planned)
  return t.rowNoPlan(week.completed + week.extra_sessions)
}

/** Barras por semana con el valor en texto: la barra es solo un apoyo visual. */
function Weeks({ weeks, current }: { weeks: AdherenceWeek[]; current: string }) {
  return (
    <section aria-labelledby="semanas-titulo" className="flex flex-col gap-2">
      <h2 id="semanas-titulo" className="text-lg font-extrabold">
        {t.weeks}
      </h2>
      <ul aria-label={t.weeks} className="flex flex-col gap-2">
        {[...weeks].reverse().map((week) => {
          const ratio = week.planned > 0 ? Math.min(1, week.completed / week.planned) : 0
          return (
            <li key={week.week_start} className="card-inset flex flex-col gap-2 px-4 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="break-words">
                  {t.week(formatDate(week.week_start))}
                  {week.week_start === current ? t.current : ''}
                </span>
                <span className="font-semibold">{rowText(week)}</span>
              </div>
              {!week.has_plan_version && week.planned === 0 ? (
                <span className="text-sm text-muted">{t.noPlanVersion}</span>
              ) : null}
              <div aria-hidden="true" className="h-2 rounded-full bg-surface-3">
                <div className="h-2 rounded-full bg-mark" style={{ width: `${ratio * 100}%` }} />
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Adherencia del período (spec 035): lo planificado contra lo hecho, sin rachas ni juicios. */
export function AdherencePage() {
  const today = useToday()
  const current = weekStart(today)
  const [period, setPeriod] = useState<number>(4)
  const from = addDaysTo(current, -7 * period)
  const query = useQuery({
    queryKey: ['training', 'adherence', from, today],
    queryFn: () => fetchAdherenceWeeks(from, today),
  })
  const weeks = query.data ?? []
  const s = summarize(weeks, current)

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link to="/entrenamiento" className="inline-flex min-h-11 items-center underline">
          {t.back}
        </Link>
      </div>
      <PageHeader title={t.title} subtitle={t.intro} />
      <div role="group" aria-label={t.periodLabel} className="flex flex-wrap gap-2">
        {PERIOD_WEEKS.map((value) => (
          <button
            key={value}
            type="button"
            className="chip"
            aria-pressed={period === value}
            onClick={() => setPeriod(value)}
          >
            {t.period(value)}
          </button>
        ))}
      </div>

      {query.isPending ? <LoadingState /> : null}
      {query.isError ? (
        <ErrorState
          message={isNetworkError(query.error) ? t.offline : t.loadError}
          onRetry={() => void query.refetch()}
        />
      ) : null}

      {query.isSuccess ? (
        <>
          <section className="card flex flex-col gap-2">
            {!s.enough ? <p role="status">{t.fewData}</p> : null}
            {s.enough && s.percent !== null ? (
              <p className="text-lg font-extrabold">
                {t.percent(`${decimal.format(s.percent)} %`, s.completed, s.planned, s.closedWeeks)}
              </p>
            ) : null}
            {s.enough && s.percent === null ? <p role="status">{t.noPlan}</p> : null}
            {s.enough && s.percent !== null && s.percent > 100 ? <p>{t.over}</p> : null}
            {s.enough ? (
              <>
                <p>{t.frequency(decimal.format(s.frequency))}</p>
                {s.plannedSets > 0 ? <p>{t.sets(s.completedSets, s.plannedSets)}</p> : null}
                <p>{t.met(s.metWeeks, s.closedWeeks)}</p>
                {s.extra > 0 ? <p className="text-sm text-muted">{t.extra(s.extra)}</p> : null}
                {s.cancelled > 0 ? (
                  <p className="text-sm text-muted">{t.cancelled(s.cancelled)}</p>
                ) : null}
              </>
            ) : null}
          </section>
          <Weeks weeks={weeks} current={current} />
          <div className="flex flex-col gap-2 text-sm text-muted">
            <p>{t.rules}</p>
            <p>{t.metRule}</p>
          </div>
          <div>
            <Link to="/entrenamiento/estancamiento" className="btn-secondary">
              {t.pauses}
            </Link>
          </div>
        </>
      ) : null}
    </div>
  )
}
