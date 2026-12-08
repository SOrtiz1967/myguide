import { useId, useState } from 'react'
import { es } from '../../copy/es'
import type { EffortScale } from '../athlete/athlete'
import { effortOptions, equivalence, formatEffort, parseEffortInput } from './effortScale'
import { MAX_SET_NOTE } from './limits'

const t = es.training.setEffort

interface SetEffortPickerProps {
  /** Número de la serie (empieza en 1), para los nombres accesibles. */
  number: number
  scale: EffortScale
  /** Esfuerzo (RPE) del borrador: '' o '8' o '8.5'. */
  effort: string
  note: string
  /** Último esfuerzo cargado en el ejercicio, para repetirlo con un toque. */
  lastEffort?: string
  error?: string
  noteError?: string
  onEffort: (value: string) => void
  onNote: (value: string) => void
}

/**
 * Esfuerzo y nota de una serie (spec 029). Está colapsado: un botón «Esfuerzo» que muestra lo elegido y, abierto,
 * opciones táctiles de 44 px. Elegir una opción lo cierra, así que cargar el esfuerzo es un toque más por serie.
 */
export function SetEffortPicker({
  number,
  scale,
  effort,
  note,
  lastEffort = '',
  error,
  noteError,
  onEffort,
  onNote,
}: SetEffortPickerProps) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const noteId = useId()
  const current = parseEffortInput(effort)
  const hasValue = current !== null && !Number.isNaN(current)
  const last = parseEffortInput(lastEffort)
  const canRepeat = !hasValue && last !== null && !Number.isNaN(last)
  const options = effortOptions(scale)

  function choose(value: string) {
    onEffort(value)
    setOpen(false)
  }

  const chip = (rpe: number) => {
    const value = String(rpe)
    const selected = hasValue && current === rpe
    return (
      <button
        key={rpe}
        type="button"
        aria-pressed={selected}
        title={equivalence(rpe)}
        className={`min-h-11 min-w-11 px-3 ${selected ? 'btn-primary' : 'btn-secondary'}`}
        onClick={() => choose(value)}
      >
        {formatEffort(rpe, scale)}
      </button>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn-secondary"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={
            hasValue ? `${t.open(number)}: ${formatEffort(current, scale)}` : t.open(number)
          }
          onClick={() => setOpen((value) => !value)}
        >
          {hasValue ? t.current(formatEffort(current, scale)) : t.button}
        </button>
        {canRepeat ? (
          <button type="button" className="btn-secondary" onClick={() => choose(lastEffort)}>
            {t.repeat(formatEffort(last, scale))}
          </button>
        ) : null}
        {note.trim() !== '' && !open ? (
          <span className="min-w-0 break-words text-sm text-muted">{note.trim()}</span>
        ) : null}
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}

      {open ? (
        <div id={panelId} className="flex flex-col gap-3 card-inset p-3">
          <p className="text-sm text-muted">
            {t.help} {t.equivalence}.
          </p>
          <div
            role="group"
            aria-label={`${t.title} ${number}: ${t.mainRange}`}
            className="flex flex-col gap-1"
          >
            <span className="text-sm font-medium">{t.mainRange}</span>
            <div className="flex flex-wrap gap-2">{options.main.map(chip)}</div>
          </div>
          <div
            role="group"
            aria-label={`${t.title} ${number}: ${t.lightRange}`}
            className="flex flex-col gap-1"
          >
            <span className="text-sm font-medium">{t.lightRange}</span>
            <div className="flex flex-wrap gap-2">{options.light.map(chip)}</div>
          </div>
          <div>
            <button type="button" className="btn-secondary" onClick={() => choose('')}>
              {t.noEffort}
            </button>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={noteId} className="text-sm font-medium">
              {t.note}
              <span className="sr-only"> de la serie {number}</span>
            </label>
            <input
              id={noteId}
              type="text"
              value={note}
              maxLength={MAX_SET_NOTE}
              autoComplete="off"
              aria-invalid={noteError ? true : undefined}
              onChange={(event) => onNote(event.target.value)}
              className="min-h-11 control px-3 py-2"
            />
            <p className="text-sm text-muted">{t.noteHint}</p>
            {noteError ? <p className="text-sm text-danger">{noteError}</p> : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
