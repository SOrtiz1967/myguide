import { ErrorState } from '../../components/ErrorState'
import { es } from '../../copy/es'
import { computePlan, type PlanInput } from './calorie'
import { macroTargets } from './macros'

const m = es.plan.macros
const number = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 })

interface MacroProposalProps {
  input: PlanInput
  busy?: boolean
  error?: string | null
  /** Fecha de hoy para mostrar con qué datos se calculó (Principio V). */
  today: string
  /** Se llama al confirmar; quien lo usa guarda. Nada se guarda solo. */
  onUse: (targets: NonNullable<ReturnType<typeof macroTargets>>) => void
}

/**
 * Los rangos de macros que acompañan al objetivo calórico (spec 027). Rangos, no valores exactos; muestran su método,
 * los datos usados y la fecha, y solo se guardan con una confirmación explícita.
 */
export function MacroProposal({ input, busy = false, error, today, onUse }: MacroProposalProps) {
  const plan = computePlan(input)
  const targets = macroTargets(input, plan)
  if (!targets) {
    return (
      <section aria-label={m.title} className="card flex flex-col gap-2 p-4">
        <h2 className="text-base font-bold">{m.title}</h2>
        <p role="note">{m.adultsOnly}</p>
      </section>
    )
  }
  const perKg = (min: number, max: number) => m.perKg(number.format(min), number.format(max))

  return (
    <section aria-labelledby="macros-titulo" className="card flex flex-col gap-3 p-4">
      <h2 id="macros-titulo" className="text-base font-bold">
        {m.title}
      </h2>
      <p className="text-muted">{m.intro}</p>
      <ul className="flex flex-col gap-1">
        <li>
          {m.protein(targets.protein.minG, targets.protein.maxG)}{' '}
          <span className="text-muted">
            {perKg(targets.protein.minPerKg, targets.protein.maxPerKg)}
          </span>
        </li>
        <li>
          {m.fat(targets.fat.minG, targets.fat.maxG)}{' '}
          <span className="text-muted">{perKg(targets.fat.minPerKg, targets.fat.maxPerKg)}</span>
        </li>
        <li>{m.carbs(targets.carbs.minG, targets.carbs.maxG)}</li>
      </ul>
      <p className="text-sm text-muted">{m.energyBasis(targets.energyKcal)}</p>
      {targets.protein.extendedMaxG !== null ? (
        <p className="text-sm text-muted">{m.extended(targets.protein.extendedMaxG)}</p>
      ) : null}
      {targets.notes.map((note) => (
        <p key={note} role="note" className="card-inset p-3 text-sm">
          {m.notes[note]}
        </p>
      ))}
      <p className="text-sm text-muted">{m.renal}</p>

      <details className="card-inset p-3">
        <summary className="cursor-pointer font-medium">{m.method.summary}</summary>
        <div className="mt-3 flex flex-col gap-1 text-sm">
          <p>
            {m.method.inputs(
              number.format(input.weightKg),
              es.onboarding.goal.options[input.goal].label,
              today,
            )}
          </p>
          <p>{m.sources}</p>
        </div>
      </details>

      {error ? <ErrorState message={`${m.notSaved} ${error}`} /> : null}
      <div>
        <button
          type="button"
          className="btn-primary"
          disabled={busy}
          onClick={() => onUse(targets)}
        >
          {busy ? m.saving : m.confirm}
        </button>
      </div>
    </section>
  )
}
