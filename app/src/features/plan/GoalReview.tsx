import { Link } from 'react-router'
import { LoadingState } from '../../components/LoadingState'
import { es } from '../../copy/es'
import type { GoalType } from '../profile/api'
import type { ReviewResult } from './reviewGoal'
import { useGoalReview } from './useGoalReview'

const r = es.plan.macros.review
const number = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 })

export function GoalReviewView({ result }: { result: ReviewResult }) {
  const e = result.evidence
  const needs = Object.entries(result.missing)
    .filter(([, lacking]) => lacking)
    .map(([key]) => key)
  return (
    <>
      <p className="font-medium">
        {result.status === 'insufficient'
          ? r.insufficient
          : result.status === 'coherent'
            ? r.coherent
            : r.suggestReview}
      </p>
      <p className="text-sm text-muted">
        {r.evidence(number.format(e.weeks), e.weighIns, e.foodDays, e.windowDays)}
      </p>
      {result.status === 'insufficient' ? (
        <ul className="list-disc pl-5 text-sm">
          {needs.map((key) => (
            <li key={key}>{r.needs[key]}</li>
          ))}
        </ul>
      ) : (
        <>
          <p className="text-sm text-muted">
            {r.trend(
              number.format(e.startAverage ?? 0),
              number.format(e.endAverage ?? 0),
              number.format(e.weeklyPct ?? 0),
            )}
          </p>
          <p className="text-sm text-muted">
            {r.expected(number.format(e.expected.min), number.format(e.expected.max))}
          </p>
          <p className="text-sm text-muted">{r.stableNote}</p>
        </>
      )}
      {result.status === 'suggest_review' ? (
        <div>
          <Link to="/plan" className="btn-secondary">
            {r.open}
          </Link>
        </div>
      ) : null}
      <p className="text-sm text-muted">{r.nothingChanges}</p>
    </>
  )
}

/** Revisión del objetivo con datos reales (spec 027): ofrece abrir la propuesta, nunca cambia nada sola. */
export function GoalReview({ goal }: { goal: GoalType | null }) {
  const review = useGoalReview(goal)
  if (!goal) return null
  return (
    <section aria-labelledby="revision-titulo" className="card flex flex-col gap-2 p-4">
      <h2 id="revision-titulo" className="text-base font-bold">
        {r.title}
      </h2>
      <p className="text-muted">{r.intro}</p>
      {review.isPending ? <LoadingState label={r.loading} /> : null}
      {review.isError ? <p role="alert">{r.loadError}</p> : null}
      {review.result ? <GoalReviewView result={review.result} /> : null}
    </section>
  )
}
