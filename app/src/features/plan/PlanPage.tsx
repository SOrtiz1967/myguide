import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { ErrorState } from '../../components/ErrorState'
import { LoadingState } from '../../components/LoadingState'
import { SuccessMessage } from '../../components/SuccessMessage'
import { es } from '../../copy/es'
import { newRequestId } from '../../lib/ids'
import { WriteError } from '../../lib/mutation'
import { saveGoal, saveMacroGoal } from '../goals/api'
import { goalHistoryKey } from '../goals/useGoalHistory'
import { macroGoalKey, useMacroGoal } from '../goals/useMacroGoal'
import { useToday } from '../meals/useToday'
import { GoalReview } from './GoalReview'
import { MacroProposal } from './MacroProposal'
import type { MacroTargets } from './macros'
import { PlanProposal } from './PlanProposal'
import { usePlanInputs } from './usePlanInputs'

const p = es.plan

/** Recalcular el objetivo calórico con los datos actuales y confirmarlo (spec 015, FR-010). */
export function PlanPage() {
  const queryClient = useQueryClient()
  const inputs = usePlanInputs()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  // Se renueva tras cada guardado confirmado: un valor nuevo es una solicitud nueva.
  const [requestId, setRequestId] = useState(newRequestId)
  const today = useToday()
  const macroGoal = useMacroGoal()
  const [macroBusy, setMacroBusy] = useState(false)
  const [macroError, setMacroError] = useState<string | null>(null)
  const [macroMessage, setMacroMessage] = useState<string | null>(null)
  const [macroRequestId, setMacroRequestId] = useState(newRequestId)

  if (inputs.isPending) return <LoadingState label={p.loading} />
  if (inputs.isError || !inputs.result) {
    return <ErrorState message={p.loadError} onRetry={inputs.refetch} />
  }

  async function use(kcal: number) {
    setBusy(true)
    setError(null)
    setSaved(false)
    try {
      await saveGoal(kcal, requestId)
      await queryClient.invalidateQueries({ queryKey: goalHistoryKey })
      setRequestId(newRequestId())
      setSaved(true)
    } catch (e) {
      setError(e instanceof WriteError ? e.message : es.errors.generic)
    } finally {
      setBusy(false)
    }
  }

  async function saveMacros(targets: MacroTargets | null) {
    if (!inputs.result?.ok) return
    const input = inputs.result.input
    setMacroBusy(true)
    setMacroError(null)
    setMacroMessage(null)
    try {
      await saveMacroGoal(
        targets
          ? {
              protein: { min: targets.protein.minG, max: targets.protein.maxG },
              fat: { min: targets.fat.minG, max: targets.fat.maxG },
              carbs: { min: targets.carbs.minG, max: targets.carbs.maxG },
              method: 'formula_015',
              inputs: {
                weight_kg: input.weightKg,
                height_cm: input.heightCm,
                age_years: input.ageYears,
                goal: input.goal,
                job: input.job,
                sessions_per_week: input.sessionsPerWeek,
                sessions_basis: input.sessionsBasis,
                energy_kcal: targets.energyKcal,
                calculated_on: today,
              },
            }
          : null,
        macroRequestId,
      )
      await queryClient.invalidateQueries({ queryKey: macroGoalKey })
      setMacroRequestId(newRequestId())
      setMacroMessage(targets ? p.macros.saved : p.macros.removed)
    } catch (e) {
      setMacroError(e instanceof WriteError ? e.message : es.errors.generic)
    } finally {
      setMacroBusy(false)
    }
  }

  const result = inputs.result

  return (
    <div className="flex max-w-xl flex-col gap-6">
      <h1 className="text-2xl font-extrabold tracking-tight">{p.title}</h1>
      <p className="text-muted">{p.pageIntro}</p>

      {result.ok ? (
        <PlanProposal
          input={result.input}
          busy={busy}
          error={error}
          onUse={(kcal) => void use(kcal)}
        />
      ) : (
        <section aria-labelledby="faltan-datos" className="card flex flex-col gap-3">
          <h2 id="faltan-datos" className="text-base font-bold">
            {p.missingTitle}
          </h2>
          <p>{p.missingIntro}</p>
          <ul className="list-disc pl-5">
            {result.missing.map((field) => (
              <li key={field}>{p.missing[field]}</li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3">
            <Link to="/perfil" className="btn-secondary">
              {p.goToProfile}
            </Link>
            {result.missing.includes('weight') ? (
              <Link to="/medidas" className="btn-secondary">
                {p.goToMeasures}
              </Link>
            ) : null}
          </div>
        </section>
      )}

      {result.ok ? (
        <>
          <MacroProposal
            input={result.input}
            today={today}
            busy={macroBusy}
            error={macroError}
            onUse={(targets) => void saveMacros(targets)}
          />
          {macroMessage ? <SuccessMessage>{macroMessage}</SuccessMessage> : null}
          {macroGoal ? (
            <section aria-label={p.macros.current} className="card flex flex-col gap-2 p-4">
              <h2 className="text-base font-bold">{p.macros.current}</h2>
              <ul className="flex flex-col gap-1">
                <li>
                  {p.macros.protein(macroGoal.protein_g?.min ?? 0, macroGoal.protein_g?.max ?? 0)}
                </li>
                <li>{p.macros.fat(macroGoal.fat_g?.min ?? 0, macroGoal.fat_g?.max ?? 0)}</li>
                <li>{p.macros.carbs(macroGoal.carbs_g?.min ?? 0, macroGoal.carbs_g?.max ?? 0)}</li>
              </ul>
              <button
                type="button"
                className="btn-secondary self-start"
                disabled={macroBusy}
                onClick={() => void saveMacros(null)}
              >
                {p.macros.remove}
              </button>
            </section>
          ) : null}
          <GoalReview goal={result.input.goal} />
        </>
      ) : null}

      {saved ? (
        <div className="flex flex-col gap-2">
          <SuccessMessage>{p.actions.saved}</SuccessMessage>
          <Link to="/objetivo" className="underline">
            {es.goal.page.title}
          </Link>
        </div>
      ) : null}
    </div>
  )
}
