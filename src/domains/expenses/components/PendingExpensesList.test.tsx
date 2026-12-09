// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { PendingExpensesList } from './PendingExpensesList'

const mockRequeue = vi.fn().mockResolvedValue(undefined)
const mockRemoveEntry = vi.fn().mockResolvedValue(undefined)
const mockFlush = vi.fn().mockResolvedValue(undefined)

vi.mock('@/src/domains/expenses/offline/outbox', () => ({
  requeue: (...args: unknown[]) => mockRequeue(...args),
  removeEntry: (...args: unknown[]) => mockRemoveEntry(...args),
}))

vi.mock('@/src/domains/expenses/offline/use-outbox', () => ({
  usePendingExpenses: () => [
    {
      clientId: 'c-1',
      status: 'failed',
      error: 'Monto inválido',
      payload: {
        amount: -500,
        category: 'entrada',
        note: 'Ticket',
        eventId: 'e-1',
        paidAt: '2026-12-01',
      },
    },
  ],
  useOutboxFlush: () => mockFlush,
}))

describe('PendingExpensesList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('allows editing a failed expense before retrying', async () => {
    render(<PendingExpensesList />)

    fireEvent.click(screen.getByRole('button', { name: /editar/i }))

    const amountInput = screen.getByLabelText(/monto/i)
    const noteInput = screen.getByLabelText(/nota/i)

    fireEvent.change(amountInput, { target: { value: '1500' } })
    fireEvent.change(noteInput, { target: { value: 'Ticket corregido' } })

    fireEvent.click(screen.getByRole('button', { name: /guardar y reintentar/i }))

    await waitFor(() => {
      expect(mockRequeue).toHaveBeenCalledWith('c-1', {
        amount: 1500,
        category: 'entrada',
        note: 'Ticket corregido',
        eventId: 'e-1',
        paidAt: '2026-12-01',
      })
      expect(mockFlush).toHaveBeenCalled()
    })
  })
})
