import { es } from '../../copy/es'
import { formatValue } from '../foods/nutrition'
import type { MacroGoal, MacroKey, MacroTarget } from '../goals/useMacroGoal'
import type { Total, TotalKey } from './mealTotals'

const t = es.meals.macroProgress
const KEYS: readonly MacroKey[] = ['protein_g', 'carbs_g', 'fat_g']

const number = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 })
const grams = (value: number) => `${number.format(value)} g`

/** El objetivo como texto: «140 g», «120 a 160 g», «hasta 80 g» o «desde 100 g». */
function targetText(target: MacroTarget): string | null {
  const { min, max } = target
  if (min !== null && max !== null)
    return min === max ? grams(max) : t.range(grams(min), grams(max))
  if (max !== null) return t.upTo(grams(max))
  if (min !== null) return t.from(grams(min))
  return null
}

function lineFor(total: Total, target: MacroTarget | undefined): string {
  const consumed = total.value === null ? formatValue(null, 'g') : grams(total.value)
  const goal = target ? targetText(target) : null
  if (goal === null) return t.consumed(consumed)
  // Con un valor único se lee «92 / 140 g»; con un rango o un tope, «92 g · 120 a 160 g».
  if (total.value !== null && target && target.min === target.max && target.max !== null) {
    return t.ofGoal(number.format(total.value), goal)
  }
  return `${consumed} · ${goal}`
}

/**
 * Lo consumido de cada macro y, si la persona definió un objetivo, junto a él: «92 / 140 g». Superarlo se dice sin
 * juicio y sin sugerir compensar (Principio IV). Sin objetivo, solo lo consumido.
 */
export function MacroProgress({
  totals,
  goal,
}: {
  totals: Record<TotalKey, Total>
  goal: MacroGoal | null
}) {
  return (
    <section aria-label={t.title} className="flex flex-col gap-2 card p-4">
      <h2 className="text-base font-bold">{t.title}</h2>
      <dl className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-3">
        {KEYS.map((key) => {
          const total = totals[key]
          const target = goal?.[key]
          const upper = target?.max ?? null
          const over = total.value !== null && upper !== null && total.value > upper
          return (
            <div key={key} className="flex flex-col gap-0.5">
              <dt className="text-muted">{es.meals.nutrients[key]}</dt>
              <dd className="tabular-nums">{lineFor(total, target)}</dd>
              {over ? (
                <dd className="text-sm text-muted">{t.over(grams(total.value! - upper!))}</dd>
              ) : null}
              {total.value !== null && total.missing > 0 ? (
                <dd className="text-sm text-muted">{t.partial}</dd>
              ) : null}
            </div>
          )
        })}
      </dl>
      {goal === null ? <p className="text-sm text-muted">{t.noGoal}</p> : null}
    </section>
  )
}
