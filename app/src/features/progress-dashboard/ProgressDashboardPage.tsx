import { useQueries, useQuery } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { PageHeader } from '../../components/PageHeader'
import { es } from '../../copy/es'
import { useMacroGoal } from '../goals/useMacroGoal'
import { useToday } from '../meals/useToday'
import { addDaysTo } from '../measures/weightSeries'
import { summarize } from '../training/adherence/adherence'
import { fetchAdherenceWeeks } from '../training/adherence/api'
import { weekStart } from '../training/progress/activity'
import { fetchCompletedDates } from '../training/progress/api'
import { fetchRecords } from '../training/records/api'
import { fetchChecksSince } from '../training/recovery/api'
import { fetchRecentExerciseIds, fetchSleepBetween } from '../training/stagnation/api'
import { useStagnationList } from '../training/stagnation/useStagnation'
import { fetchNutritionDays, fetchTrainingSets, fetchWeights } from '../trends/api'
import { PERIODS, reading, weightTrend } from './summary'

const t = es.progressDashboard
const decimal = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 })
const average = (values: number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : null

function Metric({
  label,
  value,
  detail,
}: {
  label: string
  value: string | null
  detail?: string
}) {
  return (
    <div className="card-inset flex flex-col gap-1 px-4 py-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="break-words font-semibold">{value ?? t.noData}</dd>
      {value !== null && detail ? <dd className="text-sm text-muted">{detail}</dd> : null}
    </div>
  )
}

function Block({
  title,
  failed,
  links,
  children,
}: {
  title: string
  failed: boolean
  links: Array<[string, string]>
  children: ReactNode
}) {
  return (
    <section aria-label={title} className="card flex flex-col gap-3">
      <h2 className="text-lg font-extrabold">{title}</h2>
      {failed ? (
        <p role="alert">{t.loadError}</p>
      ) : (
        <dl className="flex flex-col gap-2">{children}</dl>
      )}
      <div className="flex flex-wrap gap-2">
        {links.map(([to, label]) => (
          <Link key={to} to={to} className="btn-secondary">
            {label}
          </Link>
        ))}
      </div>
    </section>
  )
}

function useToggle(key: string): [boolean, (value: boolean) => void] {
  const [on, setOn] = useState(() => {
    try {
      return window.localStorage.getItem(key) !== 'off'
    } catch {
      return true
    }
  })
  return [
    on,
    (value) => {
      setOn(value)
      try {
        window.localStorage.setItem(key, value ? 'on' : 'off')
      } catch {
        // Sin almacenamiento la preferencia dura mientras la pantalla está abierta.
      }
    },
  ]
}

/** Progreso integral de 7, 30 o 90 días (spec 038). Solo describe: cada bloque falla por separado. */
export function ProgressDashboardPage() {
  const today = useToday()
  const [params, setParams] = useSearchParams()
  const asked = Number(params.get('periodo'))
  const days = (PERIODS as readonly number[]).includes(asked) ? asked : 30
  const from = addDaysTo(today, -(days - 1))
  const [showWeight, setShowWeight] = useToggle('myguide.dashboard.weight')
  const [showCalories, setShowCalories] = useToggle('myguide.dashboard.calories')

  const key = (name: string) => ['dashboard', name, from, today]
  const dates = useQuery({ queryKey: key('dates'), queryFn: () => fetchCompletedDates(from) })
  const adherence = useQuery({
    queryKey: key('adherence'),
    queryFn: () => fetchAdherenceWeeks(from, today),
  })
  const sets = useQuery({ queryKey: key('sets'), queryFn: () => fetchTrainingSets(from, today) })
  const exercises = useQuery({
    queryKey: key('exercises'),
    queryFn: () => fetchRecentExerciseIds(from),
  })
  const records = useQueries({
    queries: (exercises.data ?? []).map((id) => ({
      queryKey: ['training', 'records', id],
      queryFn: () => fetchRecords(id),
    })),
  })
  const stagnation = useStagnationList()
  const nutrition = useQuery({
    queryKey: key('nutrition'),
    queryFn: () => fetchNutritionDays(from, today),
  })
  const sleep = useQuery({ queryKey: key('sleep'), queryFn: () => fetchSleepBetween(from, today) })
  const checks = useQuery({ queryKey: key('checks'), queryFn: () => fetchChecksSince(from) })
  const weights = useQuery({ queryKey: key('weights'), queryFn: () => fetchWeights(from, today) })
  const macros = useMacroGoal()

  const sessions = (dates.data ?? []).filter((d) => d <= today).length
  const summary = summarize(adherence.data ?? [], weekStart(today))
  const totalSets = (sets.data ?? []).reduce((sum, w) => sum + Number(w.total_sets), 0)
  const newRecords = records.reduce(
    (sum, q) =>
      sum +
      (q.data ?? []).filter((r) => !r.isBaseline && r.sessionDate >= from && r.sessionDate <= today)
        .length,
    0,
  )
  const count = (status: string) =>
    stagnation.evaluations.filter((e) => e.result.status === status).length
  const energyDays = (nutrition.data ?? []).filter((d) => d.energy_count > 0)
  const proteinDays = (nutrition.data ?? []).filter((d) => d.protein_count > 0)
  const energy = average(energyDays.map((d) => Number(d.energy_kcal)))
  const protein = average(proteinDays.map((d) => Number(d.protein_g)))
  const proteinMin = macros?.protein_g?.min ?? null
  const sleepAvg = average((sleep.data ?? []).map((s) => s.minutes))
  const energyChecks = (checks.data ?? []).flatMap((c) =>
    c.pre_energy !== null ? [c.pre_energy] : [],
  )
  const fatigueChecks = (checks.data ?? []).flatMap((c) =>
    c.pre_fatigue !== null ? [c.pre_fatigue] : [],
  )
  const weight = weightTrend(weights.data ?? [], from, today, days)
  const text = reading({
    sessions,
    records: newRecords,
    trend: showWeight && weight.trend !== 'short' ? weight.trend : null,
  })

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link to="/" className="inline-flex min-h-11 items-center underline">
          {t.back}
        </Link>
      </div>
      <PageHeader title={t.title} subtitle={t.intro} />
      <div role="group" aria-label={t.periodLabel} className="flex flex-wrap gap-2">
        {PERIODS.map((value) => (
          <button
            key={value}
            type="button"
            className="chip"
            aria-pressed={days === value}
            onClick={() => setParams({ periodo: String(value) }, { replace: true })}
          >
            {t.period(value)}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-4">
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            checked={showWeight}
            onChange={(e) => setShowWeight(e.target.checked)}
          />
          {t.hideWeight}
        </label>
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            checked={showCalories}
            onChange={(e) => setShowCalories(e.target.checked)}
          />
          {t.hideCalories}
        </label>
      </div>

      <section aria-label={t.summary} className="card">
        <p role="status">{text ?? t.insufficient}</p>
      </section>

      <Block
        title={t.training.title}
        failed={dates.isError || adherence.isError || sets.isError}
        links={[
          ['/entrenamiento/adherencia', t.links.adherence],
          ['/entrenamiento/volumen', t.links.volume],
          ['/entrenamiento/estancamiento', t.links.stagnation],
        ]}
      >
        <Metric
          label={t.training.sessions}
          value={sessions > 0 ? String(sessions) : null}
          detail={t.period(days)}
        />
        <Metric
          label={t.training.adherence}
          value={
            summary.enough && summary.percent !== null
              ? `${decimal.format(summary.percent)} %`
              : null
          }
          detail={`${summary.completed}/${summary.planned}`}
        />
        <Metric label={t.training.sets} value={totalSets > 0 ? String(totalSets) : null} />
        <Metric label={t.training.records} value={sessions > 0 ? String(newRecords) : null} />
        <Metric
          label={t.training.progressing}
          value={stagnation.evaluations.length ? String(count('progressing')) : null}
        />
        <Metric
          label={t.training.stagnant}
          value={stagnation.evaluations.length ? String(count('stagnant')) : null}
        />
      </Block>

      <Block
        title={t.nutrition.title}
        failed={nutrition.isError}
        links={[['/tendencias', t.links.trends]]}
      >
        {showCalories ? (
          <Metric
            label={t.nutrition.energy}
            value={energy !== null ? `${decimal.format(Math.round(energy))} kcal` : null}
            detail={t.nutrition.days(energyDays.length)}
          />
        ) : null}
        <Metric
          label={t.nutrition.protein}
          value={protein !== null ? `${decimal.format(protein)} g` : null}
          detail={t.nutrition.days(proteinDays.length)}
        />
        <Metric
          label={t.nutrition.proteinGoal}
          value={
            protein !== null && proteinMin ? `${Math.round((protein / proteinMin) * 100)} %` : null
          }
        />
      </Block>

      <Block
        title={t.recovery.title}
        failed={sleep.isError || checks.isError}
        links={[
          ['/actividad', t.links.activity],
          ['/entrenamiento/recuperacion', t.links.recovery],
        ]}
      >
        <Metric
          label={t.recovery.sleep}
          value={
            sleepAvg !== null
              ? `${Math.floor(sleepAvg / 60)} h ${String(Math.round(sleepAvg % 60)).padStart(2, '0')} min`
              : null
          }
          detail={t.records(sleep.data?.length ?? 0)}
        />
        <Metric
          label={t.recovery.energy}
          value={energyChecks.length ? decimal.format(average(energyChecks)!) : null}
          detail={t.records(energyChecks.length)}
        />
        <Metric
          label={t.recovery.fatigue}
          value={fatigueChecks.length ? decimal.format(average(fatigueChecks)!) : null}
          detail={t.records(fatigueChecks.length)}
        />
      </Block>

      <Block
        title={t.body.title}
        failed={weights.isError}
        links={[
          ['/medidas', t.links.measures],
          ['/fotos', t.links.photos],
        ]}
      >
        {showWeight ? (
          <Metric
            label={t.body.weight}
            value={
              weight.current !== null
                ? t.body.value(decimal.format(weight.current), t.body[weight.trend])
                : null
            }
            detail={t.records(weights.data?.length ?? 0)}
          />
        ) : null}
      </Block>
    </div>
  )
}
