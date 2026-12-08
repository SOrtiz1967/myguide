// Spec 027 (FR-003, FR-005, FR-007, FR-008, FR-009): propuesta de macros con método, supuestos y confirmación explícita.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { es } from '../../src/copy/es'
import type { PlanInput } from '../../src/features/plan/calorie'
import { MacroProposal } from '../../src/features/plan/MacroProposal'

const m = es.plan.macros
const input: PlanInput = {
  sex: 'male',
  ageYears: 30,
  heightCm: 180,
  weightKg: 80,
  job: 'mixed',
  experience: 'intermediate',
  goal: 'muscle_gain',
  sessionsPerWeek: 4,
  sessionsBasis: 'declared',
}

describe('MacroProposal', () => {
  it('muestra rangos con su equivalencia por kilo, la energía usada y el método', async () => {
    render(<MacroProposal input={input} today="2026-12-01" onUse={vi.fn()} />)
    expect(screen.getByText(m.protein(130, 175))).toBeInTheDocument()
    expect(screen.getByText(m.carbs(425, 490))).toBeInTheDocument()
    expect(screen.getByText(m.energyBasis(3110))).toBeInTheDocument()
    expect(screen.getByText(m.renal)).toBeInTheDocument()
    await userEvent.setup().click(screen.getByText(m.method.summary))
    expect(screen.getByText(/2026-12-01/)).toBeInTheDocument()
    expect(screen.getByText(m.sources)).toBeInTheDocument()
  })

  it('no guarda nada hasta que se confirma', async () => {
    const user = userEvent.setup()
    const onUse = vi.fn()
    render(<MacroProposal input={input} today="2026-12-01" onUse={onUse} />)
    expect(onUse).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: m.confirm }))
    expect(onUse).toHaveBeenCalledTimes(1)
    expect(onUse.mock.calls[0]![0].protein).toMatchObject({ minG: 130, maxG: 175 })
  })

  it('ofrece la proteína más alta solo como opción en déficit', () => {
    render(
      <MacroProposal input={{ ...input, goal: 'fat_loss' }} today="2026-12-01" onUse={vi.fn()} />,
    )
    expect(screen.getByText(m.extended(190))).toBeInTheDocument()
  })

  it('con IMC bajo informa la nota de forma neutral', () => {
    render(
      <MacroProposal
        input={{
          ...input,
          sex: 'female',
          weightKg: 48,
          heightCm: 165,
          goal: 'fat_loss',
          job: 'sedentary',
          sessionsPerWeek: 2,
        }}
        today="2026-12-01"
        onUse={vi.fn()}
      />,
    )
    expect(screen.getByText(m.notes.lowBmi!)).toBeInTheDocument()
  })

  it('a un menor de 18 años no le propone nada ni deja confirmar', () => {
    render(<MacroProposal input={{ ...input, ageYears: 17 }} today="2026-12-01" onUse={vi.fn()} />)
    expect(screen.getByText(m.adultsOnly)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: m.confirm })).not.toBeInTheDocument()
  })

  it('un error de guardado se informa y no se da por guardado', () => {
    render(<MacroProposal input={input} today="2026-12-01" error="boom" onUse={vi.fn()} />)
    expect(screen.getByText(`${m.notSaved} boom`)).toBeInTheDocument()
  })

  it('los textos no ordenan ni prometen resultados', () => {
    const text = JSON.stringify(m).toLowerCase()
    for (const word of [
      'debes',
      'tienes que',
      'deberías',
      'garantiz',
      'seguro que',
      'perder peso rápido',
    ]) {
      expect(text).not.toContain(word)
    }
  })
})
