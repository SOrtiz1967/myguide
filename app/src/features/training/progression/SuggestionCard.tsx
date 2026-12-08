import { useState } from 'react'
import { LoadingState } from '../../../components/LoadingState'
import { es } from '../../../copy/es'
import { formatDate } from '../../../lib/format'
import type { MeasurementType } from '../../exercises/exerciseLists'
import { describeSet } from '../effortScale'
import { useEffortScale } from '../useEffortScale'
import { ProgressionSettingForm } from './ProgressionSettingForm'
import { suggestionText } from './suggestionText'
import { useSuggestion } from './useSuggestion'

const t = es.training.progression

/**
 * La sugerencia para el próximo entrenamiento de un ejercicio (spec 030): ignorable, con su porqué y su criterio
 * editable. Nunca reescribe el plan ni carga nada por la persona.
 */
export function SuggestionCard({
  exerciseId,
  measurementType,
  sessionId = null,
}: {
  exerciseId: string
  measurementType: MeasurementType
  sessionId?: string | null
}) {
  const state = useSuggestion(exerciseId, measurementType, sessionId)
  const scale = useEffortScale()
  const [ignored, setIgnored] = useState(false)
  const [editing, setEditing] = useState(false)
  const [why, setWhy] = useState(false)
  const s = state.suggestion

  if (state.isPending) return <LoadingState label={t.title} />
  if (state.isError || !s) return null
  if (ignored) return null

  return (
    <section aria-label={t.title} className="card-inset flex flex-col gap-2 p-3">
      <h4 className="font-bold">{t.title}</h4>
      <p>{suggestionText(s)}</p>
      <div className="flex flex-wrap gap-2">
        {s.used.length > 0 ? (
          <button
            type="button"
            className="btn-secondary"
            aria-expanded={why}
            onClick={() => setWhy(!why)}
          >
            {t.why}
          </button>
        ) : null}
        <button
          type="button"
          className="btn-secondary"
          aria-expanded={editing}
          onClick={() => setEditing(!editing)}
        >
          {t.changeCriterion}
        </button>
        <button type="button" className="btn-secondary" onClick={() => setIgnored(true)}>
          {t.ignore}
        </button>
      </div>
      {why ? (
        <div className="flex flex-col gap-1 text-sm">
          <p>{t.rule[s.reason] ?? ''}</p>
          <p className="text-muted">{t.whyIntro}</p>
          <ul className="list-disc pl-5">
            {s.used.map((session) => (
              <li key={session.date}>
                {formatDate(session.date)}:{' '}
                {session.sets
                  .map((set) => describeSet(measurementType, set, scale, s.usedEffort))
                  .join(' · ')}
              </li>
            ))}
          </ul>
          {!s.usedEffort && s.status !== 'insufficient' ? (
            <p className="text-muted">{t.noEffort}</p>
          ) : null}
          <p className="text-muted">{t.criterion}</p>
        </div>
      ) : null}
      {editing ? (
        <ProgressionSettingForm
          exerciseId={exerciseId}
          kind={state.kind}
          current={state.setting}
          onSaved={() => setEditing(false)}
        />
      ) : null}
    </section>
  )
}
