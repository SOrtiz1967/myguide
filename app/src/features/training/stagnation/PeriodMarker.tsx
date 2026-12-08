import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Field } from '../../../components/Field'
import { es } from '../../../copy/es'
import { formatDate } from '../../../lib/format'
import { newRequestId } from '../../../lib/ids'
import { WriteError } from '../../../lib/mutation'
import { useToday } from '../../meals/useToday'
import { deletePeriod, savePeriod, type PeriodKind } from './api'
import { stagnationKey, usePeriods } from './useStagnation'

const t = es.stagnation.periods

/** Marca descargas y pausas para que no cuenten como estancamiento (y, más adelante, tampoco como falta de adherencia). */
export function PeriodMarker() {
  const today = useToday()
  const queryClient = useQueryClient()
  const periods = usePeriods()
  const [kind, setKind] = useState<PeriodKind>('deload')
  const [start, setStart] = useState(today)
  const [end, setEnd] = useState(today)
  const [note, setNote] = useState('')
  const [requestId, setRequestId] = useState(newRequestId)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: stagnationKey })
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setMessage(null)
    setError(null)
    if (start === '' || end === '') {
      setError(t.errors.required)
      return
    }
    setBusy(true)
    try {
      await savePeriod({ kind, start, end, note }, requestId)
      setRequestId(newRequestId())
      setNote('')
      setMessage(t.saved)
      await refresh()
    } catch (e) {
      setError(e instanceof WriteError ? e.message : t.errors.generic)
    } finally {
      setBusy(false)
    }
  }

  async function remove(id: string) {
    setMessage(null)
    setError(null)
    try {
      await deletePeriod(id)
      setMessage(t.removed)
      await refresh()
    } catch (e) {
      setError(e instanceof WriteError ? e.message : t.errors.generic)
    }
  }

  return (
    <section aria-labelledby="periodos-titulo" className="card flex flex-col gap-3">
      <h2 id="periodos-titulo" className="text-lg font-extrabold">
        {t.title}
      </h2>
      <p className="text-sm text-muted">{t.intro}</p>
      <form
        onSubmit={(event) => void submit(event)}
        noValidate
        className="card-inset flex flex-col gap-3 p-3"
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="period-kind" className="text-sm font-medium">
            {t.kind}
          </label>
          <select
            id="period-kind"
            className="min-h-11 control px-3 py-2"
            value={kind}
            onChange={(event) => setKind(event.target.value as PeriodKind)}
          >
            <option value="deload">{t.kinds.deload}</option>
            <option value="pause">{t.kinds.pause}</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field
            label={t.start}
            type="date"
            value={start}
            onChange={(event) => setStart(event.target.value)}
          />
          <Field
            label={t.end}
            type="date"
            value={end}
            onChange={(event) => setEnd(event.target.value)}
          />
        </div>
        <Field
          label={t.note}
          maxLength={200}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
        <div>
          <button type="submit" className="btn-primary" disabled={busy}>
            {t.add}
          </button>
        </div>
      </form>
      {message ? (
        <p role="status" className="text-sm">
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      {periods.isSuccess && periods.data.length === 0 ? (
        <p className="text-muted">{t.empty}</p>
      ) : null}
      {periods.isSuccess && periods.data.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {periods.data.map((period) => (
            <li
              key={period.id}
              className="card-inset flex flex-wrap items-center justify-between gap-2 px-4 py-3"
            >
              <span className="break-words">
                <strong>{t.kinds[period.kind]}</strong> ·{' '}
                {t.range(formatDate(period.start_date), formatDate(period.end_date))}
                {period.note ? ` · ${period.note}` : ''}
              </span>
              <button
                type="button"
                className="btn-secondary"
                aria-label={t.removeLabel(
                  t.kinds[period.kind],
                  formatDate(period.start_date),
                  formatDate(period.end_date),
                )}
                onClick={() => void remove(period.id)}
              >
                {t.remove}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
