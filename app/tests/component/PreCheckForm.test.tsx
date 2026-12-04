// Spec 034: chequeo previo y posterior — todo opcional, sin valor por defecto, quitar tocando de nuevo y textos sin causalidad.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { es } from '../../src/copy/es'
import { saveCheck } from '../../src/features/training/recovery/api'
import { PostCheckForm, PreCheckForm } from '../../src/features/training/recovery/SessionChecks'

vi.mock('../../src/features/training/recovery/api', () => ({ saveCheck: vi.fn() }))
vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-query')>()),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}))

const t = es.recovery

describe('PreCheckForm', () => {
  it('nada viene elegido y guardar sin tocar nada manda todo como vacío', async () => {
    vi.mocked(saveCheck).mockResolvedValue(undefined)
    render(<PreCheckForm sessionId="s1" stored={null} />)
    expect(screen.queryAllByRole('button', { pressed: true })).toHaveLength(0)
    await userEvent.click(screen.getByRole('button', { name: t.pre.save }))
    expect(saveCheck).toHaveBeenCalledWith(
      's1',
      { sleep: null, energy: null, fatigue: null, stress: null, aches: null, note: null },
      undefined,
      expect.any(String),
    )
    expect(await screen.findByText(t.saved)).toBeInTheDocument()
  })

  it('completa solo dos campos y manda el resto sin dato', async () => {
    vi.mocked(saveCheck).mockResolvedValue(undefined)
    render(<PreCheckForm sessionId="s1" stored={null} />)
    await userEvent.click(
      screen.getByRole('button', { name: t.scaleOption(t.pre.fatigue, 4, 'alta') }),
    )
    await userEvent.click(screen.getByRole('button', { name: t.aches.knees }))
    await userEvent.click(screen.getByRole('button', { name: t.pre.save }))
    expect(saveCheck).toHaveBeenCalledWith(
      's1',
      { sleep: null, energy: null, fatigue: 4, stress: null, aches: ['knees'], note: null },
      undefined,
      expect.any(String),
    )
  })

  it('tocar de nuevo la opción elegida la quita', async () => {
    render(<PreCheckForm sessionId="s1" stored={null} />)
    const option = screen.getByRole('button', { name: t.scaleOption(t.pre.energy, 2, 'baja') })
    await userEvent.click(option)
    expect(option).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(option)
    expect(option).toHaveAttribute('aria-pressed', 'false')
  })

  it('muestra lo ya guardado y un error del servidor sin dar por guardado', async () => {
    vi.mocked(saveCheck).mockImplementation(async () => {
      throw new Error('boom')
    })
    render(
      <PreCheckForm
        sessionId="s1"
        stored={{
          session_id: 's1',
          pre_sleep: 4,
          pre_energy: null,
          pre_fatigue: null,
          pre_stress: null,
          pre_aches: null,
          pre_note: null,
          post_performance: null,
          post_difficulty: null,
          post_completed: null,
          post_note: null,
        }}
      />,
    )
    expect(
      screen.getByRole('button', { name: t.scaleOption(t.pre.sleep, 4, 'bueno') }),
    ).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: t.pre.save }))
    expect(await screen.findByRole('alert')).toHaveTextContent(t.errors.generic)
    expect(screen.queryByText(t.saved)).not.toBeInTheDocument()
  })
})

describe('PostCheckForm', () => {
  it('manda el rendimiento, la dificultad y si completó', async () => {
    vi.mocked(saveCheck).mockResolvedValue(undefined)
    render(<PostCheckForm sessionId="s1" stored={null} />)
    await userEvent.click(
      screen.getByRole('button', { name: t.scaleOption(t.post.performance, 5, 'muy alto') }),
    )
    await userEvent.click(screen.getByRole('button', { name: t.post.completedYes }))
    await userEvent.click(screen.getByRole('button', { name: t.post.save }))
    expect(saveCheck).toHaveBeenCalledWith(
      's1',
      undefined,
      { performance: 5, difficulty: null, completed: true, note: null },
      expect.any(String),
    )
  })
})

describe('textos de la spec 034', () => {
  it('ninguno afirma causalidad, diagnostica ni nombra condiciones', () => {
    const all = JSON.stringify(es.recovery, (_, value) =>
      typeof value === 'function' ? value('x', 1, 2, 3, 'y', 'lower', '5 %', 4) : value,
    )
    expect(all).not.toMatch(
      /por eso|debido a|causa|sobreentren|depresi|enfermedad|síndrome|diagnóstico/i,
    )
  })
})
