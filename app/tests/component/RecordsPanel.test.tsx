// Spec 032: panel de récords y aviso de la sesión — vigentes, punto de partida, estimación de 1RM y estados.
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { es } from '../../src/copy/es'
import { RecordsPanel } from '../../src/features/training/records/RecordsPanel'
import type { RecordEvent } from '../../src/features/training/records/recordTypes'

const useRecords = vi.fn()
vi.mock('../../src/features/training/records/useRecords', () => ({
  useRecords: (...args: unknown[]) => useRecords(...args),
}))

const t = es.records

const ev = (over: Partial<RecordEvent>): RecordEvent => ({
  type: 'max_weight',
  repRange: null,
  value: 27.5,
  weightKg: 27.5,
  reps: 10,
  sessionId: 's2',
  sessionDate: '2026-10-08',
  setPosition: 1,
  isBaseline: false,
  ...over,
})

const ready = (data: RecordEvent[]) =>
  useRecords.mockReturnValue({ isPending: false, isError: false, isSuccess: true, data })

const renderPanel = (name = 'Press inclinado') =>
  render(
    <MemoryRouter>
      <RecordsPanel exerciseId="e1" exerciseName={name} />
    </MemoryRouter>,
  )

describe('RecordsPanel', () => {
  beforeEach(() => useRecords.mockReset())

  it('sin récords dice que todavía no hay, sin inventar', () => {
    ready([])
    renderPanel()
    expect(screen.getByRole('status')).toHaveTextContent(t.empty)
  })

  it('muestra el récord vigente de cada tipo con fecha y enlace a la sesión', () => {
    ready([
      ev({ value: 25, weightKg: 25, sessionId: 's1', sessionDate: '2026-10-01', isBaseline: true }),
      ev({}),
    ])
    renderPanel()
    const item = screen.getByRole('heading', { name: t.types.max_weight }).closest('li')!
    expect(within(item).getByText('27,5 kg × 10')).toBeInTheDocument()
    expect(within(item).getByText(/08\/10\/2026/)).toBeInTheDocument()
    expect(within(item).getByRole('link', { name: t.session })).toHaveAttribute(
      'href',
      '/entrenamiento/sesion/s2',
    )
    expect(screen.queryByText(/25 kg × 10/)).not.toBeInTheDocument()
  })

  it('rotula el punto de partida', () => {
    ready([ev({ isBaseline: true })])
    renderPanel()
    expect(screen.getByText(new RegExp(t.baseline))).toBeInTheDocument()
  })

  it('el 1RM estimado se rotula como estimación con su método y margen', () => {
    ready([ev({ type: 'best_e1rm', value: 36.67, weightKg: 27.5, reps: 10 })])
    renderPanel()
    expect(screen.getByText('≈ 36,5 kg (estimación, ±8%)')).toBeInTheDocument()
    expect(screen.getByText(t.e1rm.method)).toBeInTheDocument()
    expect(screen.queryByText(t.e1rm.deadlift)).not.toBeInTheDocument()
  })

  it('en peso muerto avisa que suele subestimarse', () => {
    ready([ev({ type: 'best_e1rm', value: 140, weightKg: 120, reps: 5 })])
    renderPanel('Peso muerto')
    expect(screen.getByText(t.e1rm.deadlift)).toBeInTheDocument()
  })

  it('marca una mejora de 8 % o más del 1RM estimado', () => {
    ready([
      ev({ type: 'best_e1rm', value: 100, isBaseline: true, sessionId: 's1' }),
      ev({ type: 'best_e1rm', value: 110 }),
    ])
    renderPanel()
    expect(screen.getByText(t.e1rm.significant)).toBeInTheDocument()
  })

  it('muestra el error con reintento', () => {
    useRecords.mockReturnValue({
      isPending: false,
      isError: true,
      isSuccess: false,
      error: new Error('x'),
      refetch: vi.fn(),
      data: undefined,
    })
    renderPanel()
    expect(screen.getByText(t.loadError)).toBeInTheDocument()
  })
})
