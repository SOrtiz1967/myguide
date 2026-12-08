// Spec 030: la tarjeta de sugerencia — neutral, ignorable, con su porqué y su criterio editable.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { es } from '../../src/copy/es'
import { saveProgressionSetting } from '../../src/features/training/progression/api'
import { SuggestionCard } from '../../src/features/training/progression/SuggestionCard'
import { suggestNext } from '../../src/features/training/progression/suggestNext'
import { useSuggestion } from '../../src/features/training/progression/useSuggestion'
import { WriteError } from '../../src/lib/mutation'

vi.mock('../../src/features/training/useEffortScale', () => ({ useEffortScale: () => 'rir' }))
vi.mock('../../src/features/training/progression/useSuggestion', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('../../src/features/training/progression/useSuggestion')
  >()),
  useSuggestion: vi.fn(),
}))
vi.mock('../../src/features/training/progression/api', () => ({
  saveProgressionSetting: vi.fn(),
  fetchProgressionSetting: vi.fn(),
}))

const t = es.training.progression
const sets = (weight: number, reps: number[], effort?: number) =>
  reps.map((r) => ({ reps: r, weight_kg: weight, ...(effort ? { effort_rpe: effort } : {}) }))

function stateFor(history: { date: string; sets: ReturnType<typeof sets> }[], over = {}) {
  return {
    isPending: false,
    isError: false,
    kind: 'load' as const,
    setting: null,
    suggestion: suggestNext({ kind: 'load', sessions: history, today: '2026-12-10', ...over }),
  }
}

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <SuggestionCard exerciseId="e1" measurementType="reps_weight" />
    </QueryClientProvider>,
  )
}

const risen = [
  { date: '2026-12-08', sets: sets(60, [12, 12, 12]) },
  { date: '2026-12-01', sets: sets(60, [12, 12, 12]) },
]

beforeEach(() => {
  vi.mocked(useSuggestion).mockReset().mockReturnValue(stateFor(risen))
  vi.mocked(saveProgressionSetting).mockReset().mockResolvedValue(undefined)
})

describe('SuggestionCard', () => {
  it('sugiere con «puedes intentar», sin órdenes', () => {
    renderCard()
    expect(screen.getByText(t.raise('62,5', 8))).toBeInTheDocument()
    const text = document.body.textContent!.toLowerCase()
    for (const word of ['debes', 'tienes que', 'obligatorio', 'fracaso', 'perezos']) {
      expect(text).not.toContain(word)
    }
  })

  it('«Por qué» muestra las sesiones usadas y la regla, y dice que es una convención', async () => {
    const user = userEvent.setup()
    renderCard()
    await user.click(screen.getByRole('button', { name: t.why }))
    expect(screen.getByText(t.rule.raise!)).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByText(t.criterion)).toBeInTheDocument()
    expect(screen.getByText(t.noEffort)).toBeInTheDocument()
  })

  it('se puede ignorar y desaparece', async () => {
    const user = userEvent.setup()
    renderCard()
    await user.click(screen.getByRole('button', { name: t.ignore }))
    expect(screen.queryByRole('region', { name: t.title })).not.toBeInTheDocument()
  })

  it('con poco historial dice «sin información suficiente» y no inventa un valor', () => {
    vi.mocked(useSuggestion).mockReturnValue(stateFor([risen[0]!]))
    renderCard()
    expect(screen.getByText(t.insufficient)).toBeInTheDocument()
    expect(screen.queryByText(/Puedes intentar/)).not.toBeInTheDocument()
  })

  it('con dos sesiones bajo el mínimo ofrece las dos reducciones', () => {
    vi.mocked(useSuggestion).mockReturnValue(
      stateFor([
        { date: '2026-12-08', sets: sets(80, [6, 6, 5]) },
        { date: '2026-12-01', sets: sets(80, [7, 6, 6]) },
      ]),
    )
    renderCard()
    expect(screen.getByText(t.belowMinTwice('76', '72'))).toBeInTheDocument()
  })

  it('el criterio se edita, valida antes de enviar y solo dice «guardado» si el servidor confirma', async () => {
    const user = userEvent.setup()
    renderCard()
    await user.click(screen.getByRole('button', { name: t.changeCriterion }))
    const max = screen.getByLabelText(t.settings.repMax)
    await user.clear(max)
    await user.type(max, '6')
    await user.click(screen.getByRole('button', { name: t.settings.save }))
    expect(await screen.findByText(t.validation.range)).toBeInTheDocument()
    expect(saveProgressionSetting).not.toHaveBeenCalled()

    await user.clear(max)
    await user.type(max, '10')
    await user.click(screen.getByRole('button', { name: t.settings.save }))
    await waitFor(() => expect(saveProgressionSetting).toHaveBeenCalledTimes(1))
    expect(vi.mocked(saveProgressionSetting).mock.calls[0]![1]).toMatchObject({
      repMin: 8,
      repMax: 10,
    })
  })

  it('si el guardado falla no dice «guardado» y conserva lo escrito', async () => {
    vi.mocked(saveProgressionSetting).mockRejectedValue(new WriteError(false, es.errors.generic))
    const user = userEvent.setup()
    renderCard()
    await user.click(screen.getByRole('button', { name: t.changeCriterion }))
    await user.click(screen.getByRole('button', { name: t.settings.save }))
    expect(await screen.findByText(es.errors.generic)).toBeInTheDocument()
    expect(screen.queryByText(t.settings.saved)).not.toBeInTheDocument()
    expect(screen.getByLabelText(t.settings.repMin)).toHaveValue('8')
  })
})
