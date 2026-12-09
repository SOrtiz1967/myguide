import { describe, expect, it } from 'vitest'
import { reading, weightTrend } from '../../src/features/progress-dashboard/summary'

const w = (date: string, value: number) => ({ date, value })
const TODAY = '2026-11-30'
const FROM = '2026-11-01'

describe('tablero de progreso', () => {
  it('peso estable dentro de ±0,5 % entre los promedios de 7 días', () => {
    const base = [w('2026-11-01', 80), w('2026-11-03', 80)]
    expect(
      weightTrend([...base, w('2026-11-26', 80.2), w('2026-11-29', 80.4)], FROM, TODAY, 30).trend,
    ).toBe('stable')
    expect(
      weightTrend([...base, w('2026-11-26', 81), w('2026-11-29', 81)], FROM, TODAY, 30).trend,
    ).toBe('up')
    expect(
      weightTrend([...base, w('2026-11-26', 79), w('2026-11-29', 79)], FROM, TODAY, 30).trend,
    ).toBe('down')
  })

  it('no concluye con un pesaje aislado ni en 7 días', () => {
    expect(weightTrend([w('2026-11-01', 80), w('2026-11-29', 75)], FROM, TODAY, 30).trend).toBe(
      'short',
    )
    expect(
      weightTrend([w('2026-11-25', 80), w('2026-11-29', 80)], '2026-11-24', TODAY, 7).trend,
    ).toBe('short')
  })

  it('la lectura describe con «mientras» y no afirma causas', () => {
    const text = reading({ sessions: 12, records: 6, trend: 'stable' })!
    expect(text).toContain('mientras')
    expect(text).not.toMatch(/porque|gracias|debido|causa/i)
    expect(reading({ sessions: 3, records: 0, trend: null })).toBeNull()
  })
})
