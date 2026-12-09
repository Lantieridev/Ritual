'use client'

import { useState, useTransition } from 'react'
import { useMutation, gql } from 'urql'
import { unwrapMutation } from '@/src/graphql/mutation-result'
import { Button, inputClass } from '@/src/core/components/ui'
import { EXPENSE_CATEGORIES, getExpenseCategory } from '@/src/domains/expenses/categories'

const CreateExpenseMutation = gql`
  mutation CreateFestivalExpense($input: ExpenseCreateInput!) {
    createExpense(input: $input) { id error }
  }
`
const DeleteExpenseMutation = gql`
  mutation DeleteFestivalExpense($id: ID!) {
    deleteExpense(id: $id) { error }
  }
`

export interface FestivalExpense {
  id: string
  amount: number
  category: string
  note?: string | null
  date: string
}

interface FestivalExpensesPanelProps {
  festivalId: string
  /** Bare YYYY-MM-DD used as the date of new expenses. */
  defaultDate: string
  initialExpenses: FestivalExpense[]
}

function formatARS(amount: number) {
  return `$${amount.toLocaleString('es-AR', { maximumFractionDigits: 0 })}`
}

/**
 * Expenses of the whole festival (hotel, transport for all the days), kept
 * apart from the per-day expenses of each show (#13).
 */
export function FestivalExpensesPanel({ festivalId, defaultDate, initialExpenses }: FestivalExpensesPanelProps) {
  const [expenses, setExpenses] = useState(initialExpenses)
  const [open, setOpen] = useState(false)
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [, createExpense] = useMutation(CreateExpenseMutation)
  const [, deleteExpense] = useMutation(DeleteExpenseMutation)

  const total = expenses.reduce((sum, e) => sum + Number(e.amount), 0)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const parsed = Number(amount)
    const trimmedNote = note.trim()
    startTransition(async () => {
      const result = unwrapMutation<{ id?: string; error?: string }>(
        await createExpense({
          input: { amount: parsed, category, note: trimmedNote || undefined, festivalId, date: defaultDate },
        }),
        'createExpense',
        'No se pudo guardar el gasto.'
      )
      if (result.error || !result.id) {
        setError(result.error ?? 'No se pudo guardar el gasto.')
        return
      }
      setExpenses((prev) => [
        { id: result.id!, amount: parsed, category, note: trimmedNote || null, date: defaultDate },
        ...prev,
      ])
      setAmount('')
      setCategory('')
      setNote('')
      setOpen(false)
    })
  }

  function handleDelete(id: string) {
    setError(null)
    startTransition(async () => {
      const result = unwrapMutation<{ error?: string }>(
        await deleteExpense({ id }),
        'deleteExpense',
        'No se pudo borrar el gasto.'
      )
      if (result.error) {
        setError(result.error)
        return
      }
      setExpenses((prev) => prev.filter((x) => x.id !== id))
    })
  }

  return (
    <section>
      <div className="flex items-end justify-between gap-4 mb-4">
        <div>
          <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text">Gastos del festival</h2>
          <p className="font-display text-2xl text-ritual-bone tabular-nums mt-1">{formatARS(total)}</p>
        </div>
        {!open && (
          <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
            + Gasto
          </Button>
        )}
      </div>

      {open && (
        <form onSubmit={handleSubmit} className="border border-ritual-border bg-ritual-surface p-4 mb-4 space-y-3">
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Monto"
            aria-label="Monto"
            className={inputClass}
          />
          <select
            required
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Categoría"
            className={inputClass}
          >
            <option value="">Categoría</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c.name} value={c.name}>{c.name}</option>
            ))}
          </select>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Nota (opcional)"
            aria-label="Nota"
            className={inputClass}
          />
          <div className="flex gap-2">
            <Button type="submit" disabled={isPending}>Guardar</Button>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
          </div>
        </form>
      )}

      {error && <p role="alert" className="font-label text-xs text-ritual-red-hover mb-3">{error}</p>}

      {expenses.length === 0 ? (
        <p className="font-body text-sm text-ritual-gray-text">Todavía no cargaste gastos del festival completo.</p>
      ) : (
        <ul className="space-y-2">
          {expenses.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-3 border border-ritual-border bg-ritual-surface px-4 py-3">
              <span className="font-label text-xs text-ritual-bone">
                {getExpenseCategory(e.category).icon} {e.category}
                {e.note && <span className="text-ritual-gray-text"> · {e.note}</span>}
              </span>
              <span className="flex items-center gap-3">
                <span className="font-label text-xs tabular-nums text-ritual-bone">{formatARS(Number(e.amount))}</span>
                <button
                  type="button"
                  onClick={() => handleDelete(e.id)}
                  disabled={isPending}
                  aria-label={`Borrar gasto: ${e.category}`}
                  className="font-label text-ritual-micro uppercase text-ritual-gray-text hover:text-ritual-bone"
                >
                  Borrar
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
