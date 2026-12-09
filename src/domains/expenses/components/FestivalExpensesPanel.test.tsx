// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const mockCreate = vi.fn()
const mockDelete = vi.fn()
let call = 0

vi.mock('urql', async () => {
  const actual = await vi.importActual<typeof import('urql')>('urql')
  return {
    ...actual,
    useMutation: () => {
      call++
      return [{ fetching: false }, call % 2 === 1 ? mockCreate : mockDelete]
    },
  }
})

import { FestivalExpensesPanel } from '@/src/domains/expenses/components/FestivalExpensesPanel'

const base = [{ id: 'x1', amount: 1000, category: 'Alojamiento', note: 'Hotel', date: '2026-02-14' }]

describe('FestivalExpensesPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    call = 0
    mockCreate.mockResolvedValue({ data: { createExpense: { id: 'new1' } } })
    mockDelete.mockResolvedValue({ data: { deleteExpense: {} } })
  })

  it('shows the total of the festival-wide expenses', () => {
    render(<FestivalExpensesPanel festivalId="f1" defaultDate="2026-02-14" initialExpenses={base} />)
    expect(screen.getAllByText('$1.000')).toHaveLength(2)
    expect(screen.getByText(/Hotel/)).toBeInTheDocument()
  })

  it('creates an expense attached to the festival, not to an event', async () => {
    render(<FestivalExpensesPanel festivalId="f1" defaultDate="2026-02-14" initialExpenses={[]} />)
    await userEvent.click(screen.getByRole('button', { name: '+ Gasto' }))
    await userEvent.type(screen.getByLabelText('Monto'), '500')
    await userEvent.selectOptions(screen.getByLabelText('Categoría'), 'Transporte')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(mockCreate).toHaveBeenCalledWith({
      input: { amount: 500, category: 'Transporte', note: undefined, festivalId: 'f1', date: '2026-02-14' },
    })
    expect(await screen.findByText(/Transporte/)).toBeInTheDocument()
  })

  it('deletes an expense and drops it from the list', async () => {
    render(<FestivalExpensesPanel festivalId="f1" defaultDate="2026-02-14" initialExpenses={base} />)
    await userEvent.click(screen.getByRole('button', { name: /Borrar gasto/ }))
    expect(mockDelete).toHaveBeenCalledWith({ id: 'x1' })
    await waitFor(() => expect(screen.queryByText(/Hotel/)).not.toBeInTheDocument())
  })

  it('shows the error and keeps the list when saving fails', async () => {
    mockCreate.mockResolvedValue({ data: { createExpense: { error: 'boom' } } })
    render(<FestivalExpensesPanel festivalId="f1" defaultDate="2026-02-14" initialExpenses={[]} />)
    await userEvent.click(screen.getByRole('button', { name: '+ Gasto' }))
    await userEvent.type(screen.getByLabelText('Monto'), '500')
    await userEvent.selectOptions(screen.getByLabelText('Categoría'), 'Otro')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('boom')
  })
})
