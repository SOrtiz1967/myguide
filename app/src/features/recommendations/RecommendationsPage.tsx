import { useState } from 'react'
import { Link } from 'react-router'
import { ErrorState } from '../../components/ErrorState'
import { LoadingState } from '../../components/LoadingState'
import { PageHeader } from '../../components/PageHeader'
import { es } from '../../copy/es'
import { visible, type Area } from './rules'
import { useRecommendations } from './useRecommendations'

const t = es.recommendations
const AREAS: Area[] = ['training', 'volume', 'recovery', 'nutrition']
const IGNORED = 'myguide.recommendations.ignored'
const HIDDEN = 'myguide.recommendations.hiddenAreas'

function useStored(key: string): [string[], (next: string[]) => void] {
  const [value, setValue] = useState<string[]>(() => {
    try {
      return JSON.parse(window.localStorage.getItem(key) ?? '[]') as string[]
    } catch {
      return []
    }
  })
  return [
    value,
    (next) => {
      setValue(next)
      try {
        window.localStorage.setItem(key, JSON.stringify(next.slice(-200)))
      } catch {
        // Sin almacenamiento la preferencia dura mientras la pantalla está abierta.
      }
    },
  ]
}

export function RecommendationsPage() {
  const { isPending, isError, all } = useRecommendations()
  const [ignored, setIgnored] = useStored(IGNORED)
  const [hidden, setHidden] = useStored(HIDDEN)
  const list = visible(all, hidden, ignored)

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link to="/" className="inline-flex min-h-11 items-center underline">
          {t.back}
        </Link>
      </div>
      <PageHeader title={t.title} subtitle={t.intro} />
      <div role="group" aria-label={t.areasLabel} className="flex flex-wrap gap-2">
        {AREAS.map((area) => (
          <button
            key={area}
            type="button"
            className="chip"
            aria-pressed={!hidden.includes(area)}
            onClick={() =>
              setHidden(
                hidden.includes(area) ? hidden.filter((a) => a !== area) : [...hidden, area],
              )
            }
          >
            {t.areas[area]}
          </button>
        ))}
      </div>
      {hidden.length > 0 ? (
        <p className="text-sm text-muted">
          {t.hiddenAreas(hidden.map((a) => t.areas[a as Area]).join(', '))}
        </p>
      ) : null}
      {isPending ? <LoadingState /> : null}
      {isError ? (
        <ErrorState message={t.loadError} onRetry={() => window.location.reload()} />
      ) : null}
      {!isPending && !isError && list.length === 0 ? <p role="status">{t.none}</p> : null}
      <ul aria-label={t.title} className="flex flex-col gap-3">
        {list.map((r) => (
          <li key={r.id} className="card flex flex-col gap-2">
            <p className="text-sm text-muted">{t.areas[r.area]}</p>
            <h2 className="break-words text-lg font-extrabold">{r.headline}</h2>
            <p>
              <strong>{t.origin}:</strong> {r.origin}
            </p>
            <p className="text-sm text-muted">
              {t.period}: {r.period} · {t.confidence}: {t.confidences[r.confidence]}
            </p>
            <p>
              <strong>{t.action}:</strong> {r.action}
            </p>
            <div>
              <button
                type="button"
                className="btn-secondary"
                aria-label={t.ignoreLabel(r.headline)}
                onClick={() => setIgnored([...ignored, r.id])}
              >
                {t.ignore}
              </button>
            </div>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">{t.limits}</p>
    </div>
  )
}
