import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { ErrorState } from '../../../components/ErrorState'
import { Field } from '../../../components/Field'
import { SuccessMessage } from '../../../components/SuccessMessage'
import { es } from '../../../copy/es'
import { newRequestId } from '../../../lib/ids'
import { WriteError } from '../../../lib/mutation'
import { saveProgressionSetting } from './api'
import { defaultSetting, type ProgressionKind, type ProgressionSetting } from './defaults'
import { progressionKey } from './useSuggestion'

const t = es.training.progression
const v = t.validation

const text = (value: number) => String(value).replace('.', ',')
const parse = (value: string): number => {
  const clean = value.trim()
  return /^\d+([.,]\d+)?$/.test(clean) ? Number(clean.replace(',', '.')) : Number.NaN
}

/** Edita el criterio de progresión de un ejercicio (spec 030). No se da por guardado hasta que el servidor confirma. */
export function ProgressionSettingForm({
  exerciseId,
  kind,
  current,
  onSaved,
}: {
  exerciseId: string
  kind: ProgressionKind
  current: ProgressionSetting | null
  onSaved?: () => void
}) {
  const queryClient = useQueryClient()
  const start = current ?? defaultSetting(kind)
  const [repMin, setRepMin] = useState(text(start.repMin))
  const [repMax, setRepMax] = useState(text(start.repMax))
  const [increment, setIncrement] = useState(text(start.incrementKg))
  const [enabled, setEnabled] = useState(start.enabled)
  const [errors, setErrors] = useState<{ repMin?: string; repMax?: string; increment?: string }>({})
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [requestId, setRequestId] = useState(newRequestId)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSaved(false)
    setError(null)
    const min = parse(repMin)
    const max = parse(repMax)
    const step = parse(increment)
    const next: typeof errors = {}
    if (!Number.isInteger(min) || min < 1 || min > 49) next.repMin = v.reps
    if (!Number.isInteger(max) || max < 2 || max > 50) next.repMax = v.reps
    if (!next.repMin && !next.repMax && min >= max) next.repMax = v.range
    if (Number.isNaN(step) || step < 0 || step > 20 || (step * 4) % 1 !== 0)
      next.increment = v.increment
    setErrors(next)
    if (Object.keys(next).length > 0) return
    setBusy(true)
    try {
      await saveProgressionSetting(
        exerciseId,
        { repMin: min, repMax: max, incrementKg: step, enabled },
        requestId,
      )
      setRequestId(newRequestId())
      setSaved(true)
      await queryClient.invalidateQueries({ queryKey: progressionKey(exerciseId) })
      onSaved?.()
    } catch (e) {
      setError(e instanceof WriteError ? e.message : es.errors.generic)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      noValidate
      className="card-inset flex flex-col gap-3 p-3"
    >
      <h4 className="font-bold">{t.settings.title}</h4>
      <div className="grid grid-cols-2 gap-3">
        <Field
          label={t.settings.repMin}
          inputMode="numeric"
          autoComplete="off"
          value={repMin}
          onChange={(event) => setRepMin(event.target.value)}
          error={errors.repMin}
        />
        <Field
          label={t.settings.repMax}
          inputMode="numeric"
          autoComplete="off"
          value={repMax}
          onChange={(event) => setRepMax(event.target.value)}
          error={errors.repMax}
        />
      </div>
      {kind !== 'timed' ? (
        <Field
          label={t.settings.increment}
          hint={t.settings.incrementHint}
          inputMode="decimal"
          autoComplete="off"
          value={increment}
          onChange={(event) => setIncrement(event.target.value)}
          error={errors.increment}
        />
      ) : null}
      <label className="flex min-h-11 items-center gap-2">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => setEnabled(event.target.checked)}
        />
        <span>{t.settings.enabled}</span>
      </label>
      {error ? <ErrorState message={error} /> : null}
      {saved ? <SuccessMessage>{t.settings.saved}</SuccessMessage> : null}
      <div className="flex flex-wrap gap-3">
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? t.settings.saving : t.settings.save}
        </button>
        <button
          type="button"
          className="btn-secondary"
          disabled={busy}
          onClick={() => {
            const d = defaultSetting(kind)
            setRepMin(text(d.repMin))
            setRepMax(text(d.repMax))
            setIncrement(text(d.incrementKg))
            setEnabled(true)
            setErrors({})
          }}
        >
          {t.settings.reset}
        </button>
      </div>
    </form>
  )
}
