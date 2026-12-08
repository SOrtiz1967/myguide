import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { es } from '../../../copy/es'
import { supabase } from '../../../lib/supabase'
import { useAthlete } from '../../athlete/useAthlete'
import type { Routine } from '../api'
import { useRoutines } from '../useRoutines'
import { useWeeklyPlan } from '../useWeeklyPlan'
import {
  duration,
  groupSets,
  routineObservations,
  weekObservations,
  type AnalyzedExercise,
  type GroupSets,
  type Observation,
} from './analyze'

const t = es.analysis
const decimal = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 })
const group = (g: keyof typeof es.volume.groups) => es.volume.groups[g]

/** Los músculos actuales de cada ejercicio de las rutinas. */
function useMuscles(ids: string[]) {
  return useQuery({
    queryKey: ['training', 'analysis', 'muscles', ...ids],
    queryFn: async () => {
      if (ids.length === 0) return new Map<string, { primary: string[]; secondary: string[] }>()
      const { data, error } = await supabase
        .from('exercises')
        .select('id, primary_muscles, secondary_muscles')
        .in('id', ids)
      if (error) throw error
      return new Map(
        (data ?? []).map((e) => [
          e.id as string,
          { primary: e.primary_muscles as string[], secondary: e.secondary_muscles as string[] },
        ]),
      )
    },
  })
}

const idsOf = (routines: readonly Routine[]) =>
  [
    ...new Set(
      routines.flatMap((r) =>
        r.routine_exercises.flatMap((e) => (e.exercise_id ? [e.exercise_id] : [])),
      ),
    ),
  ].sort()

const analyzed = (
  routine: Routine,
  muscles: Map<string, { primary: string[]; secondary: string[] }>,
): AnalyzedExercise[] =>
  routine.routine_exercises.map((e) => ({
    name: e.exercise_name,
    sets: e.sets,
    primary: muscles.get(e.exercise_id ?? '')?.primary ?? [],
    secondary: muscles.get(e.exercise_id ?? '')?.secondary ?? [],
  }))

function describe(o: Observation): string {
  switch (o.type) {
    case 'uneven':
      return t.uneven(
        group(o.more.group),
        decimal.format(o.more.weighted),
        group(o.less.group),
        decimal.format(o.less.weighted),
      )
    case 'priority':
      return t.priority(group(o.group), decimal.format(o.weighted))
    case 'consecutive':
      return t.consecutive(group(o.group), `${t.days[o.days[0] - 1]} y ${t.days[o.days[1] - 1]}`)
    case 'tooLong':
      return t.tooLong(o.minutes, o.available)
    case 'repeated':
      return t.repeated(o.name)
  }
}

const STORAGE = 'myguide.analysis.hidden'
const readHidden = (): string[] => {
  try {
    return JSON.parse(window.localStorage.getItem(STORAGE) ?? '[]') as string[]
  } catch {
    return []
  }
}

/** Observaciones que se pueden ocultar; vuelven si cambian los datos (la huella es el propio texto). */
function Observations({ scope, list }: { scope: string; list: Observation[] }) {
  const [hidden, setHidden] = useState(readHidden)
  const visible = list
    .map((o) => ({ id: `${scope}|${describe(o)}`, text: describe(o) }))
    .filter((o) => !hidden.includes(o.id))
  function hide(id: string) {
    const next = [...hidden, id].slice(-100)
    setHidden(next)
    try {
      window.localStorage.setItem(STORAGE, JSON.stringify(next))
    } catch {
      // Sin almacenamiento solo se oculta mientras la pantalla está abierta.
    }
  }
  if (visible.length === 0) return <p className="text-sm">{t.none}</p>
  return (
    <div className="flex flex-col gap-2">
      <h3 className="font-bold">{t.observations}</h3>
      <ul className="flex flex-col gap-2">
        {visible.map((o) => (
          <li key={o.id} className="card-inset flex flex-col gap-2 px-4 py-3">
            <p className="break-words">{o.text}</p>
            <div>
              <button
                type="button"
                className="btn-secondary"
                aria-label={t.hideLabel(o.text)}
                onClick={() => hide(o.id)}
              >
                {t.hide}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Groups({ groups, withDays }: { groups: GroupSets[]; withDays: boolean }) {
  return (
    <>
      <ul className="flex flex-col gap-1">
        {groups.map((g) => (
          <li key={g.group} className="break-words">
            {t.groupLine(group(g.group), decimal.format(g.weighted), g.direct, g.indirect)}
            {withDays && g.days.length > 0 ? t.frequency(g.days.length) : ''}
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">{t.rule}</p>
    </>
  )
}

const minutesOf = (athlete: ReturnType<typeof useAthlete>['data']) =>
  athlete?.availability[0]?.session_minutes ?? null

/** Análisis de una rutina (spec 036). */
export function RoutineAnalysisCard({ routine }: { routine: Routine }) {
  const muscles = useMuscles(idsOf([routine]))
  const athlete = useAthlete()
  if (muscles.isPending) return null
  if (muscles.isError) return <p className="text-sm text-muted">{t.loadError}</p>
  const exercises = analyzed(routine, muscles.data)
  if (exercises.length === 0) return null
  const estimate = duration(exercises)
  const ungrouped = exercises
    .filter((e) => e.primary.length + e.secondary.length === 0)
    .map((e) => e.name)
  return (
    <section aria-labelledby="analisis-titulo" className="card flex flex-col gap-3">
      <h2 id="analisis-titulo" className="text-lg font-extrabold">
        {t.title}
      </h2>
      <p className="font-semibold">{t.duration(estimate.min, estimate.max)}</p>
      <p className="text-sm text-muted">{t.durationMethod}</p>
      <Groups groups={groupSets([{ weekday: null, exercises }])} withDays={false} />
      {ungrouped.length > 0 ? <p className="text-sm">{t.ungrouped(ungrouped.join(', '))}</p> : null}
      <Observations
        scope={`routine:${routine.id}`}
        list={routineObservations(exercises, minutesOf(athlete.data))}
      />
    </section>
  )
}

/** Análisis de la semana planificada (spec 018): reparto, frecuencia, días seguidos y prioridades del perfil. */
export function WeekAnalysisCard() {
  const plan = useWeeklyPlan()
  const routines = useRoutines()
  const athlete = useAthlete()
  const muscles = useMuscles(idsOf(routines.data ?? []))
  if (!plan.data || !routines.data || muscles.isPending || muscles.isError) return null
  const sessions = plan.data.flatMap((day) => {
    const routine = routines.data.find((r) => r.id === day.routine_id)
    return routine ? [{ weekday: day.weekday, exercises: analyzed(routine, muscles.data) }] : []
  })
  if (sessions.length === 0) return null
  const groups = groupSets(sessions)
  return (
    <section aria-labelledby="semana-analisis-titulo" className="card flex flex-col gap-3">
      <h2 id="semana-analisis-titulo" className="text-lg font-extrabold">
        {t.weekTitle}
      </h2>
      <Groups groups={groups} withDays />
      <Observations
        scope="week"
        list={weekObservations(groups, athlete.data?.preferences?.priority_muscles ?? [])}
      />
    </section>
  )
}
