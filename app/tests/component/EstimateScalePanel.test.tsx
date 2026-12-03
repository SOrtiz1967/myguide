// Spec 026 (FR-006, FR-007): ajustar la cantidad de un ítem estimado sin consultar a la IA.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { es } from '../../src/copy/es'
import { updateEntry, type MealEntry } from '../../src/features/meals/api'
import { EstimateScalePanel } from '../../src/features/meals/EstimateScalePanel'

vi.mock('../../src/features/meals/api', () => ({ updateEntry: vi.fn() }))

const t = es.meals.estimateScale

const entry = {
  id: 'e1',
  origin: 'estimated',
  original_estimate: {
    name: 'Milanesa',
    quantity_text: '2 unidades',
    energy_kcal: 520,
    protein_g: 44,
  },
} as unknown as MealEntry

function renderPanel(e: MealEntry = entry, onApplied = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <EstimateScalePanel entry={e} onApplied={onApplied} />
    </QueryClientProvider>,
  )
  return onApplied
}

beforeEach(() => {
  vi.mocked(updateEntry).mockReset().mockResolvedValue('e1')
})

describe('EstimateScalePanel', () => {
  it('no se muestra si el ítem no tiene estimación original', () => {
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <EstimateScalePanel entry={{ ...entry, original_estimate: null }} onApplied={vi.fn()} />
      </QueryClientProvider>,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('recalcula desde la estimación original, sin IA, y deja sin dato lo que no había', async () => {
    const user = userEvent.setup()
    const onApplied = renderPanel()
    await user.type(screen.getByLabelText(t.label), '0,5')
    await user.click(screen.getByRole('button', { name: t.apply }))
    await waitFor(() => expect(updateEntry).toHaveBeenCalledTimes(1))
    const [id, changes] = vi.mocked(updateEntry).mock.calls[0]!
    expect(id).toBe('e1')
    expect(changes).toMatchObject({
      energy_kcal: 260,
      protein_g: 22,
      carbs_g: null,
      quantity_text: '0,5 × (2 unidades)',
    })
    expect(onApplied).toHaveBeenCalled()
  })

  it('«Volver a la estimación original» restituye los valores y la cantidad', async () => {
    const user = userEvent.setup()
    renderPanel()
    await user.click(screen.getByRole('button', { name: t.reset }))
    await waitFor(() => expect(updateEntry).toHaveBeenCalled())
    expect(vi.mocked(updateEntry).mock.calls[0]![1]).toMatchObject({
      energy_kcal: 520,
      protein_g: 44,
      quantity_text: '2 unidades',
    })
  })

  it('un número inválido no guarda y lo explica', async () => {
    const user = userEvent.setup()
    renderPanel()
    await user.type(screen.getByLabelText(t.label), '50')
    await user.click(screen.getByRole('button', { name: t.apply }))
    expect(await screen.findByText(t.invalid)).toBeInTheDocument()
    expect(updateEntry).not.toHaveBeenCalled()
  })

  it('si el servidor falla no dice que se ajustó', async () => {
    vi.mocked(updateEntry).mockRejectedValue(new Error('boom'))
    const user = userEvent.setup()
    const onApplied = renderPanel()
    await user.type(screen.getByLabelText(t.label), '2')
    await user.click(screen.getByRole('button', { name: t.apply }))
    expect(await screen.findByText(t.failed)).toBeInTheDocument()
    expect(onApplied).not.toHaveBeenCalled()
  })
})
