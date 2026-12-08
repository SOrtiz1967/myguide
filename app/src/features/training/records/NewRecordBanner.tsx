import { es } from '../../../copy/es'
import type { WorkoutSession } from '../api'
import { baselinesOf, newRecordsOf } from './recordTypes'
import { describeRecord } from './recordText'
import { useRecordsOf } from './useRecords'

const t = es.records

/**
 * Los récords de la sesión (spec 032): sobrio, con rol de estado para lectores de pantalla, sin comparaciones con otras
 * personas. El primer registro de un ejercicio no se anuncia como récord: figura como punto de partida.
 */
export function NewRecordBanner({ session }: { session: WorkoutSession }) {
  const exercises = session.session_exercises.filter(
    (exercise): exercise is typeof exercise & { exercise_id: string } =>
      exercise.exercise_id !== null,
  )
  const queries = useRecordsOf(exercises.map((exercise) => exercise.exercise_id))

  const records: string[] = []
  const baselines: string[] = []
  exercises.forEach((exercise, index) => {
    const events = queries[index]?.data
    if (!events) return
    for (const event of newRecordsOf(events, session.id)) {
      records.push(
        t.banner.item(
          exercise.exercise_name,
          `${es.records.types[event.type]}: ${describeRecord(event)}`,
        ),
      )
    }
    if (
      baselinesOf(events, session.id).length > 0 &&
      newRecordsOf(events, session.id).length === 0
    ) {
      baselines.push(t.banner.baselineItem(exercise.exercise_name))
    }
  })

  if (records.length === 0 && baselines.length === 0) return null
  return (
    <section
      role="status"
      aria-label={t.banner.region}
      className="card-inset flex flex-col gap-2 px-4 py-3"
    >
      {records.length > 0 ? (
        <>
          <h2 className="font-semibold">{t.banner.title}</h2>
          <ul className="list-disc pl-5">
            {records.map((text) => (
              <li key={text} className="break-words">
                {text}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {baselines.length > 0 ? (
        <>
          <h2 className="font-semibold">{t.banner.baselineTitle}</h2>
          <ul className="list-disc pl-5">
            {baselines.map((text) => (
              <li key={text} className="break-words text-muted">
                {text}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  )
}
