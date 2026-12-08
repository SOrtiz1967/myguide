import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { ErrorState } from '../../components/ErrorState'
import { Field } from '../../components/Field'
import { LoadingState } from '../../components/LoadingState'
import { PageHeader } from '../../components/PageHeader'
import { es } from '../../copy/es'
import { formatDate } from '../../lib/format'
import { newRequestId } from '../../lib/ids'
import { WriteError } from '../../lib/mutation'
import { goalOn } from '../goals/goalHistory'
import { useGoalHistory } from '../goals/useGoalHistory'
import { useMacroGoal } from '../goals/useMacroGoal'
import { useToday } from '../meals/useToday'
import { addDaysTo } from '../measures/weightSeries'
import { planDayFor, useWeeklyPlan } from '../training/useWeeklyPlan'
import { deletePlan, fetchCandidateFoods, fetchPlanItems, savePlan } from './api'
import {
  deviations,
  generatePlan,
  shoppingList,
  substitutes,
  targetForDay,
  totalsOf,
  type Macros,
  type PlanItem,
} from './generatePlan'

const t = es.mealPlan
const round = (n: number) => new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(n)
const planKey = ['meal-plan'] as const

const midpoint = (
  target: { min: number | null; max: number | null } | undefined,
): number | null => {
  if (!target) return null
  const values = [target.min, target.max].filter((v): v is number => v !== null)
  return values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length
}

/** Plan de comidas del día y lista de compras (spec 028). Es una propuesta: nada se guarda hasta confirmar. */
export function MealPlanPage() {
  const today = useToday()
  const queryClient = useQueryClient()
  const [date, setDate] = useState(today)
  const [mealCount, setMealCount] = useState(4)
  const [dayChoice, setDayChoice] = useState<'rest' | 'training' | null>(null)
  const [vary, setVary] = useState(false)
  const [draft, setDraft] = useState<PlanItem[][] | null>(null)
  const [openSwap, setOpenSwap] = useState<string | null>(null)
  const [requestId, setRequestId] = useState(newRequestId)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const energy = useGoalHistory()
  const macros = useMacroGoal(date)
  const weekly = useWeeklyPlan()
  const foods = useQuery({ queryKey: [...planKey, 'foods'], queryFn: fetchCandidateFoods })
  const saved = useQuery({
    queryKey: [...planKey, 'day', date],
    queryFn: () => fetchPlanItems(date, date),
  })
  const week = useQuery({
    queryKey: [...planKey, 'week', date],
    queryFn: () => fetchPlanItems(date, addDaysTo(date, 6)),
  })

  const kcal = energy.data ? goalOn(energy.data, date) : null
  const protein = midpoint(macros?.protein_g)
  const carbs = midpoint(macros?.carbs_g)
  const fat = midpoint(macros?.fat_g)
  const base: Macros | null =
    kcal !== null && protein !== null && carbs !== null && fat !== null
      ? { kcal, protein, carbs, fat }
      : null
  const dayType = dayChoice ?? (planDayFor(weekly.data, date) ? 'training' : 'rest')
  const target = base ? targetForDay(base, dayType, vary, weekly.data?.length ?? 0) : null
  const total = draft ? totalsOf(draft.flat()) : null
  const off = total && target ? deviations(total, target) : []

  const pending = energy.isPending || foods.isPending || saved.isPending
  const failed = energy.isError || foods.isError || saved.isError

  function generate() {
    if (!target || !foods.data) return
    setMessage(null)
    setError(null)
    setDraft(generatePlan(foods.data, target, mealCount))
  }

  function update(meal: number, index: number, item: PlanItem | null) {
    setDraft(
      (current) =>
        current?.map((list, m) =>
          m !== meal ? list : list.flatMap((old, i) => (i !== index ? [old] : item ? [item] : [])),
        ) ?? null,
    )
    setOpenSwap(null)
  }

  async function confirm() {
    if (!draft) return
    setMessage(null)
    setError(null)
    try {
      await savePlan(
        date,
        dayType,
        draft
          .map((list, i) => ({
            label: t.mealNames[i] ?? t.mealNames.at(-1)!,
            items: list
              .filter((item) => item.quantity >= 1)
              .map((item) => ({ food_id: item.food.id, quantity: item.quantity })),
          }))
          .filter((meal) => meal.items.length > 0),
        target,
        requestId,
      )
      setRequestId(newRequestId())
      setMessage(t.saved)
      setDraft(null)
      await queryClient.invalidateQueries({ queryKey: planKey })
    } catch (e) {
      setError(e instanceof WriteError ? e.message : t.errors.generic)
    }
  }

  async function remove() {
    setError(null)
    try {
      await deletePlan(date)
      setMessage(t.deleted)
      await queryClient.invalidateQueries({ queryKey: planKey })
    } catch (e) {
      setError(e instanceof WriteError ? e.message : t.errors.generic)
    }
  }

  const list = shoppingList(week.data ?? [])

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link to="/comidas" className="inline-flex min-h-11 items-center underline">
          {t.back}
        </Link>
      </div>
      <PageHeader title={t.title} subtitle={t.intro} />
      {pending ? <LoadingState /> : null}
      {failed ? (
        <ErrorState message={t.loadError} onRetry={() => void queryClient.invalidateQueries()} />
      ) : null}

      {!pending && !failed ? (
        <section className="card flex flex-col gap-3">
          <Field
            label={t.date}
            type="date"
            value={date}
            onChange={(event) => {
              if (!event.target.value) return
              setDate(event.target.value)
              setDraft(null)
              setDayChoice(null)
              setMessage(null)
            }}
          />
          <div role="group" aria-label={t.meals} className="flex flex-wrap gap-2">
            {[3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                className="chip"
                aria-pressed={mealCount === n}
                onClick={() => setMealCount(n)}
              >
                {t.mealsOption(n)}
              </button>
            ))}
          </div>
          <div role="group" aria-label={t.dayType} className="flex flex-wrap gap-2">
            {(['rest', 'training'] as const).map((value) => (
              <button
                key={value}
                type="button"
                className="chip"
                aria-pressed={dayType === value}
                onClick={() => setDayChoice(value)}
              >
                {t.dayTypes[value]}
              </button>
            ))}
          </div>
          <p className="text-sm text-muted">{t.dayTypeNote}</p>
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={vary}
              onChange={(event) => setVary(event.target.checked)}
            />
            <span>{t.vary}</span>
          </label>
          <p className="text-sm text-muted">{t.varyNote}</p>

          {!target ? (
            <>
              <p role="status">{t.needGoal}</p>
              <div>
                <Link to="/plan" className="btn-secondary">
                  {t.goToGoal}
                </Link>
              </div>
            </>
          ) : (
            <>
              <p className="font-semibold">
                {t.target(
                  round(target.kcal),
                  round(target.protein),
                  round(target.carbs),
                  round(target.fat),
                )}
              </p>
              <div>
                <button type="button" className="btn-primary" onClick={generate}>
                  {t.generate}
                </button>
              </div>
              {foods.data && generatePlan(foods.data, target, mealCount) === null ? (
                <>
                  <p role="status">{t.needFoods}</p>
                  <div>
                    <Link to="/alimentos" className="btn-secondary">
                      {t.goToFoods}
                    </Link>
                  </div>
                </>
              ) : null}
            </>
          )}
        </section>
      ) : null}

      {draft && total && target ? (
        <section aria-label={t.title} className="card flex flex-col gap-3">
          <p className="font-semibold">
            {t.total(round(total.kcal), round(total.protein), round(total.carbs), round(total.fat))}
          </p>
          <p role="status">
            {off.length === 0 ? t.within : t.outside(off.map((k) => t.names[k]).join(', '))}
          </p>
          <p className="text-sm text-muted">{t.proteinGuide(round(target.protein / mealCount))}</p>
          {draft.map((meal, m) => (
            <div key={m} className="card-inset flex flex-col gap-3 p-3">
              <h2 className="font-bold">{t.mealNames[m]}</h2>
              {meal.map((item, i) => {
                const key = `${m}-${i}`
                const options = openSwap === key ? substitutes(item, foods.data ?? []) : []
                return (
                  <div key={item.food.id} className="flex flex-col gap-2">
                    <Field
                      label={t.quantity(item.food.name)}
                      hint={item.food.basis === '100ml' ? 'ml' : 'g'}
                      inputMode="numeric"
                      value={String(item.quantity)}
                      onChange={(event) =>
                        update(m, i, {
                          ...item,
                          quantity: Number(event.target.value.replace(/\D/g, '')),
                        })
                      }
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn-secondary"
                        aria-expanded={openSwap === key}
                        onClick={() => setOpenSwap(openSwap === key ? null : key)}
                      >
                        {t.substitute(item.food.name)}
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => update(m, i, null)}
                      >
                        {t.remove(item.food.name)}
                      </button>
                    </div>
                    {openSwap === key ? (
                      <div className="flex flex-wrap gap-2">
                        {options.length === 0 ? (
                          <p className="text-sm text-muted">{t.noSubstitute}</p>
                        ) : null}
                        {options.map((option) => (
                          <button
                            key={option.food.id}
                            type="button"
                            className="chip"
                            onClick={() => update(m, i, option)}
                          >
                            {t.substituteWith(option.food.name)}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
          ))}
          <p className="text-sm text-muted">{t.replaceNote}</p>
          <div>
            <button type="button" className="btn-primary" onClick={() => void confirm()}>
              {t.confirm}
            </button>
          </div>
        </section>
      ) : null}

      {message ? <p role="status">{message}</p> : null}
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}

      {saved.data && saved.data.length > 0 ? (
        <section aria-labelledby="confirmado-titulo" className="card flex flex-col gap-2">
          <h2 id="confirmado-titulo" className="text-lg font-extrabold">
            {t.savedPlan}
          </h2>
          <p className="text-sm text-muted">{formatDate(date)}</p>
          <ul className="flex flex-col gap-1">
            {saved.data.map((item) => (
              <li key={`${item.meal_slot}-${item.position}`} className="break-words">
                {item.meal_label}: {item.food_name}, {round(Number(item.quantity))}{' '}
                {item.reference_basis === '100ml' ? 'ml' : 'g'}
              </li>
            ))}
          </ul>
          <div>
            <button type="button" className="btn-secondary" onClick={() => void remove()}>
              {t.delete}
            </button>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="compras-titulo" className="card flex flex-col gap-2">
        <h2 id="compras-titulo" className="text-lg font-extrabold">
          {t.shopping.title}
        </h2>
        <p className="text-sm text-muted">{t.shopping.intro}</p>
        {list.length === 0 ? <p>{t.shopping.empty}</p> : null}
        <ul aria-label={t.shopping.title} className="flex flex-col gap-1">
          {list.map((item) => (
            <li key={`${item.name}-${item.unit}`} className="break-words">
              {item.name}: {round(item.quantity)} {item.unit}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
