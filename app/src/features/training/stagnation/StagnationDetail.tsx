import { useState } from 'react'
import { Link } from 'react-router'
import { es } from '../../../copy/es'
import { newRequestId } from '../../../lib/ids'
import { formatDate } from '../../../lib/format'
import { WriteError } from '../../../lib/mutation'
import { useQueryClient } from '@tanstack/react-query'
import { CRITERIA, DEFAULT_LEVEL, type Level } from './config'
import { dismissStagnation } from './api'
import type { Evaluation } from './evaluate'
import { describeFactor, describeSummary } from './text'
import { stagnationKey, useFactors } from './useStagnation'

const t = es.stagnation

/** Cómo se decidió, en palabras: lo que se miró y qué cuenta como mejora clara. */
export function Criteria({ level }: { level: Level | null }) {
  const effective = level ?? DEFAULT_LEVEL
  const c = CRITERIA[effective]
  return (
    <div className="flex flex-col gap-1 text-sm text-muted">
      <p>{t.criteria(c.sessions, c.minWeeks, c.windowWeeks, t.levels[effective])}</p>
      <p>{t.clear}</p>
      {level === null ? <p>{t.levelNote}</p> : null}
    </div>
  )
}

function Factors({ exerciseId, evaluation }: { exerciseId: string; evaluation: Evaluation }) {
  const tramo =
    evaluation.result.from && evaluation.result.to
      ? { from: evaluation.result.from, to: evaluation.result.to }
      : null
  const factors = useFactors(exerciseId, tramo, evaluation.efforts)
  if (factors.isPending || !factors.result) return null
  const { factors: found, missing } = factors.result
  if (found.length === 0 && missing.length === 0) return null
  return (
    <div className="flex flex-col gap-2">
      {found.length > 0 ? (
        <>
          <h4 className="font-semibold">{t.factors.title}</h4>
          <ul className="list-disc pl-5">
            {found.map((factor) => (
              <li key={factor.kind} className="break-words">
                {describeFactor(factor)}
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted">{t.factors.note}</p>
        </>
      ) : null}
      {missing.length > 0 ? (
        <p className="text-sm text-muted">
          {t.factors.missingTitle}: {missing.map((kind) => t.factors.missingNames[kind]).join(', ')}
          .
        </p>
      ) : null}
    </div>
  )
}

/** El detalle de un ejercicio: estado, qué se comparó, factores y cómo descartar el aviso. */
export function StagnationDetail({
  exerciseId,
  evaluation,
  level,
  showLink = false,
}: {
  exerciseId: string
  evaluation: Evaluation
  level: Level | null
  showLink?: boolean
}) {
  const queryClient = useQueryClient()
  const [requestId, setRequestId] = useState(newRequestId)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const { result } = evaluation

  async function dismiss() {
    setError(null)
    try {
      await dismissStagnation(exerciseId, evaluation.totalSessions, requestId)
      setRequestId(newRequestId())
      setDone(true)
      await queryClient.invalidateQueries({ queryKey: stagnationKey })
    } catch (e) {
      setError(e instanceof WriteError ? e.message : t.dismissError)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="break-words font-semibold">{evaluation.name}</h3>
        <span className="font-semibold">{t.status[result.status]}</span>
      </div>

      {result.status === 'stagnant' && result.from && result.to ? (
        <>
          <p>{t.summary(result.tramo.length, formatDate(result.from), formatDate(result.to))}</p>
          {result.baseline && result.best ? (
            <p className="text-sm text-muted">
              {t.compared(
                describeSummary(evaluation.kind, result.baseline),
                describeSummary(evaluation.kind, result.best),
              )}
            </p>
          ) : null}
          <Factors exerciseId={exerciseId} evaluation={evaluation} />
        </>
      ) : null}
      {result.status === 'effort_improving' ? <p>{t.effortImproving}</p> : null}
      {result.status === 'progressing' && result.improvement ? (
        <p>{t.improved[result.improvement]}</p>
      ) : null}
      {result.status === 'insufficient' && result.reason ? <p>{t.reasons[result.reason]}</p> : null}

      <Criteria level={level} />

      <div className="flex flex-wrap gap-3">
        {result.status === 'stagnant' && !evaluation.dismissed && !done ? (
          <button type="button" className="btn-secondary" onClick={() => void dismiss()}>
            {t.dismiss}
          </button>
        ) : null}
        {showLink ? (
          <Link to={`/ejercicios/${exerciseId}/evolucion`} className="btn-secondary">
            {t.seeExercise}
          </Link>
        ) : null}
      </div>
      {done ? (
        <p role="status" className="text-sm">
          {t.dismissed}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}
