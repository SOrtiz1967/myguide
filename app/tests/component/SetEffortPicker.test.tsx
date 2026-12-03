// Spec 029: el selector de esfuerzo de una serie — colapsado, táctil, accesible y sin completar nada por la persona.
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { es } from '../../src/copy/es'
import { SetEffortPicker } from '../../src/features/training/SetEffortPicker'

const t = es.training.setEffort

function Harness({
  scale = 'rir' as 'rir' | 'rpe',
  lastEffort,
  onChange,
}: {
  scale?: 'rir' | 'rpe'
  lastEffort?: string
  onChange?: (effort: string, note: string) => void
}) {
  const [effort, setEffort] = useState('')
  const [note, setNote] = useState('')
  return (
    <SetEffortPicker
      number={2}
      scale={scale}
      effort={effort}
      note={note}
      lastEffort={lastEffort}
      onEffort={(value) => {
        setEffort(value)
        onChange?.(value, note)
      }}
      onNote={(value) => {
        setNote(value)
        onChange?.(effort, value)
      }}
    />
  )
}

describe('SetEffortPicker', () => {
  it('empieza colapsado y sin valor', () => {
    render(<Harness />)
    const button = screen.getByRole('button', { name: t.open(2) })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(button).toHaveTextContent(t.button)
    expect(screen.queryByRole('group')).not.toBeInTheDocument()
  })

  it('elegir un valor lo guarda en RPE, se cierra y muestra lo elegido en la escala', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: t.open(2) }))
    await user.click(screen.getByRole('button', { name: '2 RIR' }))
    expect(onChange).toHaveBeenLastCalledWith('8', '')
    expect(screen.queryByRole('group')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: `${t.open(2)}: 2 RIR` })).toHaveTextContent(
      t.current('2 RIR'),
    )
  })

  it('en escala RPE ofrece pasos de 0,5 y guarda el mismo dato', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness scale="rpe" onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: t.open(2) }))
    await user.click(screen.getByRole('button', { name: 'RPE 8,5' }))
    expect(onChange).toHaveBeenLastCalledWith('8.5', '')
  })

  it('separa el rango habitual del esfuerzo ligero (aproximado)', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: t.open(2) }))
    const main = screen.getByRole('group', { name: new RegExp(t.mainRange) })
    const light = screen.getByRole('group', { name: new RegExp(t.lightRange.slice(0, 10)) })
    expect(within(main).getAllByRole('button')).toHaveLength(5)
    expect(within(light).getAllByRole('button')).toHaveLength(5)
    expect(within(main).getByRole('button', { name: '0 RIR' })).toBeInTheDocument()
    expect(within(light).getByRole('button', { name: '5 RIR' })).toBeInTheDocument()
  })

  it('las opciones miden al menos 44 px y la ayuda dice el margen de error', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: t.open(2) }))
    expect(screen.getByText(new RegExp('±1 repetición'))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '2 RIR' }).className).toContain('min-h-11')
  })

  it('ofrece repetir el último esfuerzo con un toque y no lo completa solo', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness lastEffort="8" onChange={onChange} />)
    expect(onChange).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: t.repeat('2 RIR') }))
    expect(onChange).toHaveBeenCalledWith('8', '')
    expect(screen.queryByRole('button', { name: t.repeat('2 RIR') })).not.toBeInTheDocument()
  })

  it('«Sin indicar» borra el esfuerzo y la nota se escribe aparte', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: t.open(2) }))
    await user.click(screen.getByRole('button', { name: '1 RIR' }))
    await user.click(screen.getByRole('button', { name: new RegExp(t.open(2)) }))
    await user.type(screen.getByLabelText(new RegExp(t.note)), 'se movió lento')
    expect(onChange).toHaveBeenLastCalledWith('9', 'se movió lento')
    await user.click(screen.getByRole('button', { name: t.noEffort }))
    expect(onChange).toHaveBeenLastCalledWith('', 'se movió lento')
  })

  it('el panel se puede recorrer con el teclado', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.tab()
    expect(screen.getByRole('button', { name: t.open(2) })).toHaveFocus()
    await user.keyboard('{Enter}')
    await user.tab()
    expect(screen.getByRole('button', { name: '0 RIR' })).toHaveFocus()
  })
})
