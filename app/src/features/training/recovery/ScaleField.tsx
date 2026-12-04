import { es } from '../../../copy/es'

const t = es.recovery

/** Una escala de 1 a 5 con etiquetas en texto. Tocar de nuevo la opción elegida la quita: nunca hay un valor por defecto. */
export function ScaleField({
  label,
  labels,
  value,
  onChange,
}: {
  label: string
  labels: readonly string[]
  value: number | null
  onChange: (value: number | null) => void
}) {
  return (
    <div role="group" aria-label={t.scaleGroup(label)} className="flex flex-col gap-1">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex flex-wrap gap-2">
        {labels.map((text, index) => {
          const option = index + 1
          return (
            <button
              key={option}
              type="button"
              className="chip"
              aria-pressed={value === option}
              aria-label={t.scaleOption(label, option, text)}
              onClick={() => onChange(value === option ? null : option)}
            >
              {text}
            </button>
          )
        })}
      </div>
    </div>
  )
}
