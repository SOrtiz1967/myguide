// Spec 033: tarjeta de progreso reciente — estados, detalle de lo comparado, factores sin causalidad y descarte.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { es } from '../../src/copy/es'
import { dismissStagnation } from '../../src/features/training/stagnation/api'
import type { Evaluation } from '../../src/features/training/stagnation/evaluate'
import { StagnationCard } from '../../src/features/training/stagnation/StagnationCard'

const useExerciseStagnation = vi.fn()
const useFactors = vi.fn()
vi.mock('../../src/features/training/stagnation/useStagnation', () => ({
  useExerciseStagnation: (...args: unknown[]) => useExerciseStagnation(...args),
  useLevel: () => ({ level: 'intermediate', isPending: false }),
  useFactors: (...args: unknown[]) => useFactors(...args),
  stagnationKey: ['training', 'stagnation'],
}))
vi.mock('../../src/features/training/stagnation/api', () => ({ dismissStagnation: vi.fn() }))
vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-query')>()),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}))

const t = es.stagnation

const evaluation = (
  over: Partial<Evaluation['result']> = {},
  extra: Partial<Evaluation> = {},
): Evaluation => ({
  name: 'Press e2e',
  kind: 'weighted',
  dismissed: false,
  totalSessions: 8,
  efforts: [],
  result: {
    status: 'stagnant',
    reason: null,
    improvement: null,
    tramo: Array.from({ length: 5 }, (_, i) => ({
      sessionId: `s${i}`,
      date: `2026-11-0${i + 1}`,
      sets: [],
    })),
    from: '2026-11-01',
    to: '2026-11-29',
    baseline: { weightKg: 27.5, reps: 9, volume: 750, effort: null },
    best: { weightKg: 27.5, reps: 10, volume: 800, effort: null },
    eligible: 8,
    ...over,
  },
  ...extra,
})

const show = (value: Evaluation | null) => {
  useExerciseStagnation.mockReturnValue({ isPending: false, evaluation: value })
  return render(
    <MemoryRouter>
      <StagnationCard exerciseId="e1" rows={[]} />
    </MemoryRouter>,
  )
}

describe('StagnationCard', () => {
  beforeEach(() => {
    useExerciseStagnation.mockReset()
    useFactors.mockReset()
    useFactors.mockReturnValue({ isPending: false, result: { factors: [], missing: [] } })
    vi.mocked(dismissStagnation).mockReset()
  })

  it('muestra «Posible estancamiento» con las sesiones, el período y lo comparado', () => {
    show(evaluation())
    expect(screen.getByText(t.status.stagnant)).toBeInTheDocument()
    expect(screen.getByText(t.summary(5, '01/11/2026', '29/11/2026'))).toBeInTheDocument()
    expect(screen.getByText(t.compared('27,5 kg × 9', '27,5 kg × 10'))).toBeInTheDocument()
    expect(screen.getByText(t.clear)).toBeInTheDocument()
  })

  it('con datos insuficientes lo dice y no marca estancamiento', () => {
    show(evaluation({ status: 'insufficient', reason: 'few_sessions' }))
    expect(screen.getByText(t.status.insufficient)).toBeInTheDocument()
    expect(screen.getByText(t.reasons.few_sessions)).toBeInTheDocument()
    expect(screen.queryByText(t.status.stagnant)).not.toBeInTheDocument()
  })

  it('el esfuerzo que mejora con el mismo rendimiento se indica y no se marca', () => {
    show(evaluation({ status: 'effort_improving' }))
    expect(screen.getByText(t.effortImproving)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t.dismiss })).not.toBeInTheDocument()
  })

  it('los factores se presentan como coincidencias, con su nota y los faltantes', () => {
    useFactors.mockReturnValue({
      isPending: false,
      result: {
        factors: [
          {
            kind: 'sleep',
            direction: 'lower',
            current: 400,
            previous: 450,
            periodDays: 29,
            sampleSize: 25,
          },
        ],
        missing: ['effort'],
      },
    })
    show(evaluation())
    expect(screen.getByText(t.factors.title)).toBeInTheDocument()
    expect(screen.getByText(/Menor sueño promedio/)).toBeInTheDocument()
    expect(screen.getByText(t.factors.note)).toBeInTheDocument()
    expect(screen.getByText(/Sin datos suficientes para mirar: esfuerzo/)).toBeInTheDocument()
  })

  it('descartar el aviso lo guarda con la cantidad de sesiones y lo confirma', async () => {
    vi.mocked(dismissStagnation).mockResolvedValue(undefined)
    show(evaluation())
    await userEvent.click(screen.getByRole('button', { name: t.dismiss }))
    expect(dismissStagnation).toHaveBeenCalledWith('e1', 8, expect.any(String))
    expect(await screen.findByText(t.dismissed)).toBeInTheDocument()
  })

  it('un aviso descartado no se repite', () => {
    show(evaluation({}, { dismissed: true }))
    expect(screen.queryByRole('button', { name: t.dismiss })).not.toBeInTheDocument()
    expect(screen.getByText(t.dismissed)).toBeInTheDocument()
  })
})

describe('textos de la spec 033', () => {
  it('ninguno afirma causalidad ni da órdenes', () => {
    const all = JSON.stringify(es.stagnation, (_, value) =>
      typeof value === 'function' ? value('lower', '1', '2', 3, 4) : value,
    )
    expect(all).not.toMatch(/causa|por eso|debido a|porque|deb[eé]s|tenés que/i)
  })
})
