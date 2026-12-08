import { useState } from 'react'
import { Link } from 'react-router'
import { ErrorState } from '../../../components/ErrorState'
import { LoadingState } from '../../../components/LoadingState'
import { PageHeader } from '../../../components/PageHeader'
import { es } from '../../../copy/es'
import { isNetworkError } from '../../../lib/errors'
import { formatDate } from '../../../lib/format'
import type { Pattern } from './findPatterns'
import type { PersistentSignal } from './persistentSignal'
import { useRecovery } from './useRecovery'

const t = es.recovery.page
const percent = new Intl.NumberFormat('es-AR', { style: 'percent', maximumFractionDigits: 0 })

const DISMISS_KEY = 'myguide.recovery.dismissedSignal'
const readDismissed = (): string | null => {
  try {
    return window.localStorage.getItem(DISMISS_KEY)
  } catch {
    return null
  }
}

export function PatternCard({ pattern }: { pattern: Pattern }) {
  return (
    <li className="card-inset flex flex-col gap-1 px-4 py-3">
      <p>
        {t.pattern(
          pattern.sessions,
          formatDate(pattern.from),
          formatDate(pattern.to),
          pattern.withFactor,
          t.factorNames[pattern.factor],
          pattern.difference < 0 ? 'lower' : 'higher',
          percent.format(Math.abs(pattern.difference)),
          pattern.withoutFactor,
        )}
      </p>
      <p className="text-sm text-muted">{t.observed}</p>
    </li>
  )
}

/** Nota neutral ante una señal persistente: sugiere revisar y, si sigue, consultar a un profesional; no diagnostica. */
export function PersistentSignalNote({ signal }: { signal: PersistentSignal }) {
  const [dismissed, setDismissed] = useState<string | null>(readDismissed)
  const id = `${signal.kind}:${signal.start}`
  if (dismissed === id) {
    return (
      <p role="status" className="text-sm text-muted">
        {t.signal.dismissed}
      </p>
    )
  }
  function dismiss() {
    try {
      window.localStorage.setItem(DISMISS_KEY, id)
    } catch {
      // Sin almacenamiento solo se oculta mientras la pantalla está abierta.
    }
    setDismissed(id)
  }
  return (
    <section
      role="note"
      aria-label={es.recovery.page.seePage}
      className="card-inset flex flex-col gap-2 px-4 py-3"
    >
      <p>{t.signal[signal.kind](signal.checks, signal.spanDays)}</p>
      <p>{t.signal.suggestion}</p>
      <div>
        <button type="button" className="btn-secondary" onClick={dismiss}>
          {t.signal.dismiss}
        </button>
      </div>
    </section>
  )
}

/** Patrones entre recuperación y rendimiento, con período y cantidad de datos (spec 034). Solo observa. */
export function RecoveryPage() {
  const query = useRecovery()
  const data = query.data
  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link to="/entrenamiento" className="inline-flex min-h-11 items-center underline">
          {t.back}
        </Link>
      </div>
      <PageHeader title={t.title} subtitle={t.intro} />
      {query.isPending ? <LoadingState /> : null}
      {query.isError ? (
        <ErrorState
          message={isNetworkError(query.error) ? t.offline : t.loadError}
          onRetry={() => void query.refetch()}
        />
      ) : null}
      {data?.signal ? <PersistentSignalNote signal={data.signal} /> : null}
      {data && data.patterns.length > 0 ? (
        <ul aria-label={t.title} className="flex flex-col gap-2">
          {data.patterns.map((pattern) => (
            <PatternCard key={pattern.factor} pattern={pattern} />
          ))}
        </ul>
      ) : null}
      {data && data.patterns.length === 0 ? (
        <section className="card flex flex-col gap-2">
          <p role="status" className="font-semibold">
            {t.insufficient}
          </p>
          <p className="text-sm text-muted">{t.insufficientBody}</p>
        </section>
      ) : null}
      {data ? (
        <div className="flex flex-col gap-1 text-sm text-muted">
          <p>{t.criteria}</p>
          <p>{t.rangeNote}</p>
          <p>{t.noTrain}</p>
        </div>
      ) : null}
    </div>
  )
}
