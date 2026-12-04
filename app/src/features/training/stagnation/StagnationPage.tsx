import { Link } from 'react-router'
import { ErrorState } from '../../../components/ErrorState'
import { LoadingState } from '../../../components/LoadingState'
import { PageHeader } from '../../../components/PageHeader'
import { es } from '../../../copy/es'
import { PeriodMarker } from './PeriodMarker'
import { Criteria, StagnationDetail } from './StagnationDetail'
import { useStagnationList } from './useStagnation'

const t = es.stagnation

/** Los ejercicios con sesiones seguidas sin mejora clara, con su porqué (spec 033). Solo observa: no cambia nada. */
export function StagnationPage() {
  const list = useStagnationList()
  const stagnant = list.evaluations.filter((e) => e.result.status === 'stagnant' && !e.dismissed)

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link to="/entrenamiento" className="inline-flex min-h-11 items-center underline">
          {t.back}
        </Link>
      </div>
      <PageHeader title={t.title} subtitle={t.intro} />

      {list.isPending ? <LoadingState /> : null}
      {list.isError ? (
        <ErrorState message={t.loadError} onRetry={() => window.location.reload()} />
      ) : null}

      {!list.isPending && !list.isError && stagnant.length === 0 ? (
        <section className="card flex flex-col gap-2">
          <p role="status" className="font-semibold">
            {t.none}
          </p>
          <p className="text-sm text-muted">{t.noneBody}</p>
          <Criteria level={list.level} />
        </section>
      ) : null}

      {stagnant.length > 0 ? (
        <ul aria-label={t.title} className="flex flex-col gap-3">
          {stagnant.map((evaluation) => (
            <li key={evaluation.exerciseId} className="card">
              <StagnationDetail
                exerciseId={evaluation.exerciseId}
                evaluation={evaluation}
                level={list.level}
                showLink
              />
            </li>
          ))}
        </ul>
      ) : null}

      <PeriodMarker />
    </div>
  )
}
