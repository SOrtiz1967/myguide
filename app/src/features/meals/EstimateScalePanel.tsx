import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { ErrorState } from '../../components/ErrorState'
import { Field } from '../../components/Field'
import { es } from '../../copy/es'
import { updateEntry, type MealEntry } from './api'
import { parseFactor, scaleEstimate, scaledQuantityText } from './estimateScale'

const t = es.meals.estimateScale

/**
 * Ajusta la cantidad de un ítem estimado por IA (spec 026, FR-006 y FR-007): multiplica la estimación original, sin
 * consultar a la IA, y permite volver a ella. El ítem sigue marcado como «estimado».
 */
export function EstimateScalePanel({
  entry,
  onApplied,
}: {
  entry: MealEntry
  onApplied: () => void
}) {
  const original = entry.original_estimate
  const queryClient = useQueryClient()
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (!original) return null

  async function apply(factor: number) {
    if (!original) return
    setBusy(true)
    setError(null)
    try {
      const values = scaleEstimate(original, factor)
      await updateEntry(entry.id, {
        ...values,
        quantity_text: scaledQuantityText(original, factor),
      })
      await queryClient.invalidateQueries({ queryKey: ['meals'] })
      setText('')
      onApplied()
    } catch {
      setError(t.failed)
    } finally {
      setBusy(false)
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const factor = parseFactor(text)
    if (factor === null || Number.isNaN(factor)) {
      setError(t.invalid)
      return
    }
    void apply(factor)
  }

  return (
    <form onSubmit={submit} noValidate className="card flex flex-col gap-3 p-4">
      <h2 className="text-base font-bold">{t.title}</h2>
      <p className="text-sm text-muted">{t.hint}</p>
      <Field
        label={t.label}
        inputMode="decimal"
        autoComplete="off"
        value={text}
        onChange={(event) => setText(event.target.value)}
        error={error === t.invalid ? error : undefined}
      />
      {error && error !== t.invalid ? <ErrorState message={error} /> : null}
      <div className="flex flex-wrap gap-3">
        <button type="submit" className="btn-primary" disabled={busy}>
          {t.apply}
        </button>
        <button
          type="button"
          className="btn-secondary"
          disabled={busy}
          onClick={() => void apply(1)}
        >
          {t.reset}
        </button>
      </div>
    </form>
  )
}
