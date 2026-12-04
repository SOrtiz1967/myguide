import { Link } from 'react-router'
import { es } from '../../copy/es'
import { formatDate } from '../../lib/format'
import { measurementLabel } from '../exercises/exerciseLists'
import type { WorkoutSession } from './api'
import { sessionStateLabel } from './calendar'
import { todayLocal } from './dates'
import { DeleteSession } from './DeleteSession'
import { PlannedActions } from './PlannedActions'
import { Differences, PlanList } from './PlanVsDone'
import { draftFromSession } from './sessionEditorState'
import { anySetEffort, describeSet } from './effortScale'
import { effortLabel, markLabels, setsCountLabel } from './trainingText'
import { useEffortScale } from './useEffortScale'
import { NewRecordBanner } from './records/NewRecordBanner'
import { SessionChecks } from './recovery/SessionChecks'

const t = es.training
const s = t.session

/** Encabezado común de una sesión: fecha, estado y marcas. */
export function SessionHeader({ session }: { session: WorkoutSession }) {
  const marks = markLabels(session)
  return (
    <header className="flex flex-col gap-1">
      <h1 className="break-words text-2xl font-extrabold tracking-tight">
        {s.title(formatDate(session.session_date))}
      </h1>
      <p className="text-muted">
        {[sessionStateLabel(session, todayLocal()), ...marks].join(' · ')}
      </p>
      {session.routine_name ? (
        <p className="break-words text-muted">{t.plan.fromRoutine(session.routine_name)}</p>
      ) : null}
      {session.has_plan && session.routine_id === null ? (
        <p className="text-sm text-muted">{t.plan.routineGone}</p>
      ) : null}
    </header>
  )
}

/** Lo realizado: cada ejercicio con sus series (con unidades), su esfuerzo percibido y su nota. */
export function DoneList({ session }: { session: WorkoutSession }) {
  const scale = useEffortScale()
  const exercises = [...session.session_exercises].sort((a, b) => a.position - b.position)
  if (exercises.length === 0) return <p className="text-muted">{s.noExercises}</p>
  return (
    <ul className="flex flex-col gap-4">
      {exercises.map((exercise) => {
        const sets = [...exercise.session_sets].sort((a, b) => a.position - b.position)
        const hasSetEffort = anySetEffort(sets)
        return (
          <li key={exercise.id} className="flex flex-col gap-2 card-inset p-4">
            <div className="min-w-0">
              <h3 className="break-words text-base font-bold">{exercise.exercise_name}</h3>
              <p className="text-sm text-muted">
                {measurementLabel(exercise.measurement_type)} · {setsCountLabel(sets.length)}
              </p>
            </div>
            {sets.length > 0 ? (
              <ol className="ml-5 list-decimal">
                {sets.map((set) => (
                  <li key={set.id}>
                    {describeSet(exercise.measurement_type, set, scale, hasSetEffort)}
                    {set.note ? <span className="text-muted"> — {set.note}</span> : null}
                  </li>
                ))}
              </ol>
            ) : null}
            <p className="text-sm">
              {s.effort}: {effortLabel(exercise.effort)}
            </p>
            {exercise.note ? (
              <p className="whitespace-pre-line break-words">{exercise.note}</p>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}

/** Vista de una sesión que no se está editando (realizada, planificada o cancelada). */
export function SessionSummaryView({
  session,
  onCorrect,
}: {
  session: WorkoutSession
  /** Reabre el editor para corregir una sesión realizada. */
  onCorrect?: () => void
}) {
  const plan = [...session.session_plan_items].sort((a, b) => a.position - b.position)
  const draft = draftFromSession(session)
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link to="/entrenamiento" className="inline-flex min-h-11 items-center underline">
          {s.back}
        </Link>
      </div>
      <SessionHeader session={session} />

      {session.corrected_at ? (
        <p className="text-sm text-muted">
          {s.correctedOn(
            formatDate(new Intl.DateTimeFormat('en-CA').format(new Date(session.corrected_at))),
          )}
        </p>
      ) : null}
      {session.status === 'completed' ? (
        <div className="flex flex-wrap gap-3">
          {onCorrect ? (
            <button type="button" className="btn-primary" onClick={onCorrect}>
              {s.correct}
            </button>
          ) : null}
          <DeleteSession sessionId={session.id} />
        </div>
      ) : null}

      {session.status === 'cancelled' ? (
        <p className="text-muted">{t.planning.cancelledNote}</p>
      ) : null}
      {session.status === 'planned' || session.status === 'cancelled' ? (
        <div className="flex flex-col gap-3">
          <PlannedActions session={session} withRoutineChange />
          <div>
            <DeleteSession sessionId={session.id} />
          </div>
        </div>
      ) : null}

      {plan.length > 0 ? (
        <section aria-labelledby="plan-titulo" className="card flex flex-col gap-2">
          <h2 id="plan-titulo" className="text-lg font-extrabold">
            {s.planTitle}
          </h2>
          <PlanList
            plan={plan}
            draft={draft}
            finished={session.status === 'completed' && !session.marked_complete}
          />
        </section>
      ) : (
        <p className="text-muted">{t.noPlan}</p>
      )}

      {session.status === 'completed' && session.marked_complete ? (
        <p role="note" className="card-inset text-sm">
          {t.today.markedNote}
        </p>
      ) : null}

      {session.status === 'completed' && !session.marked_complete ? (
        <section aria-labelledby="realizado-titulo" className="card flex flex-col gap-3">
          <h2 id="realizado-titulo" className="text-lg font-extrabold">
            {s.doneTitle}
          </h2>
          <DoneList session={session} />
        </section>
      ) : null}

      {session.status === 'completed' && !session.marked_complete ? (
        <NewRecordBanner session={session} />
      ) : null}

      {session.status === 'completed' && !session.marked_complete ? (
        <Differences plan={plan} draft={draft} />
      ) : null}

      {session.status !== 'cancelled' ? <SessionChecks session={session} /> : null}

      {session.session_date_changes.length > 0 ? (
        <section aria-labelledby="recorrido-titulo" className="card flex flex-col gap-2">
          <h2 id="recorrido-titulo" className="text-lg font-extrabold">
            {t.planning.path}
          </h2>
          <ol className="ml-5 list-decimal">
            {[...session.session_date_changes]
              .sort((a, b) => a.created_at.localeCompare(b.created_at))
              .map((change) => (
                <li key={change.id}>
                  {t.planning.pathStep(formatDate(change.from_date), formatDate(change.to_date))}
                </li>
              ))}
          </ol>
        </section>
      ) : null}

      {session.note ? (
        <section aria-labelledby="nota-titulo" className="card flex flex-col gap-1">
          <h2 id="nota-titulo" className="text-lg font-extrabold">
            {s.note}
          </h2>
          <p className="whitespace-pre-line break-words">{session.note}</p>
        </section>
      ) : null}
    </div>
  )
}
