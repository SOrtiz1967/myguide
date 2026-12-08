// Spec 026 (FR-004, FR-005): progreso de macros del día — consumido y objetivo, sin juicio al superarlo.
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { es } from '../../src/copy/es'
import { MacroProgress } from '../../src/features/meals/MacroProgress'
import { sumEntries } from '../../src/features/meals/mealTotals'

const t = es.meals.macroProgress
const totals = sumEntries([
  { energy_kcal: 500, protein_g: 92, carbs_g: 60, fat_g: 20 },
  { energy_kcal: 300, protein_g: null, carbs_g: 40, fat_g: 10 },
])

describe('MacroProgress', () => {
  it('con un valor único muestra «92 / 140 g»', () => {
    render(<MacroProgress totals={totals} goal={{ protein_g: { min: 140, max: 140 } }} />)
    expect(screen.getByText('92 / 140 g')).toBeInTheDocument()
  })

  it('con un rango muestra lo consumido junto al rango', () => {
    render(<MacroProgress totals={totals} goal={{ carbs_g: { min: 80, max: 120 } }} />)
    expect(screen.getByText(`100 g · ${t.range('80 g', '120 g')}`)).toBeInTheDocument()
  })

  it('un macro sin objetivo muestra solo lo consumido', () => {
    render(<MacroProgress totals={totals} goal={{ protein_g: { min: 140, max: 140 } }} />)
    expect(screen.getByText(t.consumed('30 g'))).toBeInTheDocument()
  })

  it('superar el objetivo se informa sin juicio ni compensación', () => {
    render(<MacroProgress totals={totals} goal={{ carbs_g: { min: null, max: 80 } }} />)
    expect(screen.getByText(t.over('20 g'))).toBeInTheDocument()
    const text = document.body.textContent!.toLowerCase()
    for (const word of ['debes', 'compens', 'ejercicio', 'saltar', 'restring', 'culpa', 'mal ']) {
      expect(text).not.toContain(word)
    }
  })

  it('un macro que falta en algún ítem lo dice y no cuenta como cero', () => {
    render(<MacroProgress totals={totals} goal={null} />)
    expect(screen.getByText(t.consumed('92 g'))).toBeInTheDocument()
    expect(screen.getByText(t.partial)).toBeInTheDocument()
  })

  it('sin ningún dato de un macro dice «sin dato»', () => {
    const empty = sumEntries([{ energy_kcal: 100, protein_g: null, carbs_g: null, fat_g: null }])
    render(<MacroProgress totals={empty} goal={null} />)
    expect(screen.getAllByText(t.consumed('sin dato'))).toHaveLength(3)
  })
})
