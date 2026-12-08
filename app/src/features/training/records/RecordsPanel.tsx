import { Link } from 'react-router'
import { ErrorState } from '../../../components/ErrorState'
import { LoadingState } from '../../../components/LoadingState'
import { es } from '../../../copy/es'
import { isNetworkError } from '../../../lib/errors'
import { formatDate } from '../../../lib/format'
import { isDeadlift, isSignificantGain } from './estimate1rm'
import { currentRecords, previousOf, type RecordEvent } from './recordTypes'
import { describeRecord } from './recordText'
import { useRecords } from './useRecords'

const t = es.records

/** Orden fijo de los tipos en pantalla. */
const ORDER = [
  'max_weight',
  'reps_at_weight',
  'best_set_volume',
  'best_session_volume',
  'best_e1rm',
  'best_in_range',
  'best_duration',
  'best_distance',
] as const

function Row({
  event,
  events,
  exerciseName,
}: {
  event: RecordEvent
  events: RecordEvent[]
  exerciseName: string | undefined
}) {
  const previous = event.type === 'best_e1rm' ? previousOf(events, event) : null
  const significant = previous !== null && isSignificantGain(previous.value, event.value)
  return (
    <li className="card-inset flex flex-col gap-1 px-4 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="font-semibold">
          {t.types[event.type]}
          {event.repRange === null && event.type === 'reps_at_weight' ? '' : ''}
        </h3>
        <span className="break-words font-semibold">{describeRecord(event)}</span>
      </div>
      <p className="text-sm text-muted">
        {event.isBaseline ? `${t.baseline} · ` : ''}
        {t.on(formatDate(event.sessionDate))} ·{' '}
        <Link to={`/entrenamiento/sesion/${event.sessionId}`} className="underline">
          {t.session}
        </Link>
      </p>
      {event.type === 'best_e1rm' ? (
        <>
          <p className="text-sm text-muted">{t.e1rm.method}</p>
          {isDeadlift(exerciseName) ? <p className="text-sm">{t.e1rm.deadlift}</p> : null}
          {significant ? <p className="text-sm">{t.e1rm.significant}</p> : null}
        </>
      ) : null}
    </li>
  )
}

/** Los récords vigentes de un ejercicio, con su fecha y su sesión de origen. Sin rankings ni insignias. */
export function RecordsPanel({
  exerciseId,
  exerciseName,
}: {
  exerciseId: string
  exerciseName?: string
}) {
  const query = useRecords(exerciseId)
  const events = query.data ?? []
  const current = currentRecords(events)
  const rows = ORDER.flatMap((type) => current.filter((event) => event.type === type))

  return (
    <section aria-labelledby="records-titulo" className="card flex flex-col gap-3">
      <h2 id="records-titulo" className="text-lg font-extrabold">
        {t.title}
      </h2>
      <p className="text-sm text-muted">{t.intro}</p>
      {query.isPending ? <LoadingState /> : null}
      {query.isError ? (
        <ErrorState
          message={isNetworkError(query.error) ? t.offline : t.loadError}
          onRetry={() => void query.refetch()}
        />
      ) : null}
      {query.isSuccess && rows.length === 0 ? (
        <p role="status" className="card-inset px-4 py-3">
          {t.empty}. {t.emptyBody}
        </p>
      ) : null}
      {rows.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {rows.map((event) => (
            <Row
              key={`${event.type}|${event.repRange}|${event.weightKg}`}
              event={event}
              events={events}
              exerciseName={exerciseName}
            />
          ))}
        </ul>
      ) : null}
    </section>
  )
}
