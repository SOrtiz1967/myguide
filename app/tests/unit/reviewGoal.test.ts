// Spec 027 (FR-006, FR-013): revisión con datos reales por tendencias; sin información suficiente no concluye.
import { describe, expect, it } from 'vitest'
import { reviewGoal, type ReviewInput } from '../../src/features/plan/reviewGoal'
import { addDaysTo } from '../../src/features/measures/weightSeries'

const today = '2026-12-01'
const day = (offset: number) => addDaysTo(today, -offset)

/** Pesajes cada tres días durante 6 semanas, con el peso moviéndose `weeklyKg` por semana desde `start`. */
function weighIns(start: number, weeklyKg: number) {
  const points: { date: string; value: number }[] = []
  for (let offset = 42; offset >= 1; offset -= 3) {
    points.push({ date: day(offset), value: start + (weeklyKg * (42 - offset)) / 7 })
  }
  return points
}
const allDays = Array.from({ length: 42 }, (_, i) => day(i + 1))

const input = (over: Partial<ReviewInput> = {}): ReviewInput => ({
  goal: 'fat_loss',
  today,
  weights: weighIns(80, -0.4),
  foodDays: allDays,
  ...over,
})

describe('reviewGoal', () => {
  it('perder grasa con −0,4 kg por semana sobre 80 kg (−0,5 %): coherente', () => {
    const r = reviewGoal(input())
    expect(r.status).toBe('coherent')
    expect(r.evidence.weeklyPct).toBeLessThan(0)
    expect(r.evidence.weeklyPct).toBeGreaterThanOrEqual(-1)
    expect(r.evidence.weighIns).toBe(14)
  })

  it('perder grasa con el peso quieto: sugiere revisar', () => {
    const r = reviewGoal(input({ weights: weighIns(80, 0) }))
    expect(r.status).toBe('suggest_review')
    expect(r.evidence.stable).toBe(true)
  })

  it('ganar músculo con +0,3 kg por semana: coherente; perdiendo peso: sugiere revisar', () => {
    expect(reviewGoal(input({ goal: 'muscle_gain', weights: weighIns(70, 0.25) })).status).toBe(
      'coherent',
    )
    expect(reviewGoal(input({ goal: 'muscle_gain', weights: weighIns(70, -0.4) })).status).toBe(
      'suggest_review',
    )
  })

  it('recomposición: peso estable (±0,5 % en el período) es coherente', () => {
    expect(reviewGoal(input({ goal: 'recomposition', weights: weighIns(80, 0.02) })).status).toBe(
      'coherent',
    )
    expect(reviewGoal(input({ goal: 'recomposition', weights: weighIns(80, -0.5) })).status).toBe(
      'suggest_review',
    )
  })

  it('con menos de 8 pesajes no concluye y dice qué falta', () => {
    const r = reviewGoal(input({ weights: weighIns(80, -0.4).slice(0, 7) }))
    expect(r.status).toBe('insufficient')
    expect(r.missing.weighIns).toBe(true)
  })

  it('con menos del 70 % de días con comida no concluye', () => {
    const r = reviewGoal(input({ foodDays: allDays.slice(0, 20) }))
    expect(r.status).toBe('insufficient')
    expect(r.missing.foodDays).toBe(true)
  })

  it('con 6 semanas pero sin pesajes al final no concluye (no reacciona a uno o dos pesajes sueltos)', () => {
    const r = reviewGoal(input({ weights: weighIns(80, -0.4).filter((w) => w.date < day(14)) }))
    expect(r.status).toBe('insufficient')
    expect(r.missing.edges || r.missing.weeks).toBe(true)
  })

  it('sin datos devuelve «sin información suficiente», no un valor', () => {
    const r = reviewGoal(input({ weights: [], foodDays: [] }))
    expect(r.status).toBe('insufficient')
    expect(r.evidence.changePct).toBeNull()
  })

  it('es determinista y no modifica la entrada', () => {
    const data = input()
    const copy = JSON.stringify(data)
    expect(reviewGoal(data)).toEqual(reviewGoal(data))
    expect(JSON.stringify(data)).toBe(copy)
  })
})
