// Spec 031: pantalla de volumen por grupo muscular — datos, semana en curso, sin datos, comparación y avisos neutrales.
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { es } from '../../src/copy/es'
import { VolumePage } from '../../src/features/training/volume/VolumePage'
import {
  summarizeWeeks,
  type VolumeRow,
  type WeekInfo,
} from '../../src/features/training/volume/volume'

const useVolume = vi.fn()
vi.mock('../../src/features/training/volume/useVolume', () => ({
  useVolume: (...args: unknown[]) => useVolume(...args),
}))
vi.mock('../../src/features/meals/useToday', () => ({ useToday: () => '2026-11-11' }))

const t = es.volume

const row = (over: Partial<VolumeRow>): VolumeRow => ({
  week_start: '2026-11-02',
  muscle: 'chest',
  direct_sets: 6,
  indirect_sets: 0,
  days: ['2026-11-02'],
  direct_days: ['2026-11-02'],
  session_ids: ['a'],
  direct_session_ids: ['a'],
  ...over,
})
const info = (week_start: string, over: Partial<WeekInfo> = {}): WeekInfo => ({
  week_start,
  sessions: 1,
  sets_without_muscle: 0,
  light_sets: 0,
  ...over,
})

function ready(rows: VolumeRow[], weeks: WeekInfo[]) {
  useVolume.mockReturnValue({
    isPending: false,
    isError: false,
    isSuccess: true,
    data: { rows, weeks: summarizeWeeks(rows, weeks, '2026-11-11') },
  })
}

function renderPage() {
  return render(
    <MemoryRouter>
      <VolumePage />
    </MemoryRouter>,
  )
}

describe('VolumePage', () => {
  beforeEach(() => useVolume.mockReset())

  it('sin ninguna sesión realizada muestra el estado vacío', () => {
    ready([], [])
    renderPage()
    expect(screen.getByText(t.empty)).toBeInTheDocument()
  })

  it('la semana en curso sin sesiones dice «sin datos», no 0 series', () => {
    ready([row({})], [info('2026-11-02')])
    renderPage()
    expect(screen.getByText(t.noData)).toBeInTheDocument()
    expect(screen.getByText(t.inProgress)).toBeInTheDocument()
  })

  it('muestra series directas, indirectas y ponderadas del grupo, y la regla', async () => {
    ready(
      [
        row({ muscle: 'chest', direct_sets: 8 }),
        row({ muscle: 'triceps', direct_sets: 0, indirect_sets: 4 }),
      ],
      [info('2026-11-02')],
    )
    renderPage()
    await userEvent.selectOptions(
      screen.getByLabelText(t.weekLabel),
      t.weekOption('02/11/2026', '08/11/2026', false),
    )
    const list = screen.getByRole('list', { name: t.title })
    const chest = within(list).getByRole('heading', { name: t.groups.chest }).closest('li')!
    expect(within(chest).getByText(t.row.weighted('8'))).toBeInTheDocument()
    expect(within(chest).getByText(/8 directas/)).toBeInTheDocument()
    const triceps = within(list).getByRole('heading', { name: t.groups.triceps }).closest('li')!
    expect(within(triceps).getByText(t.row.weighted('2'))).toBeInTheDocument()
    expect(within(triceps).getByText(t.bands.veryLow)).toBeInTheDocument()
    expect(screen.getByText(t.rule)).toBeInTheDocument()
    expect(screen.getByText(t.warmupNote)).toBeInTheDocument()
  })

  it('con menos de 3 semanas cerradas dice que no hay información suficiente', async () => {
    ready([row({})], [info('2026-11-02')])
    renderPage()
    await userEvent.selectOptions(
      screen.getByLabelText(t.weekLabel),
      t.weekOption('02/11/2026', '08/11/2026', false),
    )
    expect(screen.getByText(t.compare.insufficient)).toBeInTheDocument()
  })

  it('avisa las series sin grupo y las livianas sin contar', async () => {
    ready([row({})], [info('2026-11-02', { sets_without_muscle: 3, light_sets: 2 })])
    renderPage()
    await userEvent.selectOptions(
      screen.getByLabelText(t.weekLabel),
      t.weekOption('02/11/2026', '08/11/2026', false),
    )
    expect(screen.getByText(t.withoutMuscle(3))).toBeInTheDocument()
    expect(screen.getByText(t.lightNote(2))).toBeInTheDocument()
  })

  it('el aviso por sesión aparece con más de 12 series directas y no afirma una cantidad necesaria', async () => {
    ready([row({ direct_sets: 14 })], [info('2026-11-02')])
    renderPage()
    await userEvent.selectOptions(
      screen.getByLabelText(t.weekLabel),
      t.weekOption('02/11/2026', '08/11/2026', false),
    )
    expect(screen.getByText(t.sessionWarning)).toBeInTheDocument()
    expect(screen.getByText(t.bands.guide)).toBeInTheDocument()
  })

  it('muestra el error con reintento', () => {
    useVolume.mockReturnValue({
      isPending: false,
      isError: true,
      isSuccess: false,
      error: new Error('x'),
      refetch: vi.fn(),
      data: undefined,
    })
    renderPage()
    expect(screen.getByText(t.loadError)).toBeInTheDocument()
  })
})
