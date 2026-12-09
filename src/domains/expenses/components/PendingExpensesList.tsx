'use client'

import { useState } from 'react'
import { Button } from '@/src/core/components/ui'
import { removeEntry, requeue } from '@/src/domains/expenses/offline/outbox'
import { useOutboxFlush, usePendingExpenses } from '@/src/domains/expenses/offline/use-outbox'

function formatARS(amount: number) {
  return `$${amount.toLocaleString('es-AR', { maximumFractionDigits: 0 })}`
}

interface PendingExpensesListProps {
  /** Only show entries linked to this event (used on the event page). */
  eventId?: string
}

/**
 * Expenses saved on this device that the server hasn't confirmed yet.
 * `pending` ones sync by themselves; `failed` ones were refused by the
 * server and wait for the user to edit, retry or discard them.
 */
export function PendingExpensesList({ eventId }: PendingExpensesListProps) {
  const entries = usePendingExpenses(eventId)
  const flush = useOutboxFlush()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [amountInput, setAmountInput] = useState('')
  const [noteInput, setNoteInput] = useState('')

  if (entries.length === 0) return null

  async function retry(clientId: string) {
    await requeue(clientId)
    await flush()
  }

  function startEdit(clientId: string, amount: number, note?: string) {
    setEditingId(clientId)
    setAmountInput(String(amount))
    setNoteInput(note ?? '')
  }

  async function saveAndRetry(clientId: string, payload: (typeof entries)[number]['payload']) {
    const parsedAmount = Number(amountInput)
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return
    await requeue(clientId, {
      ...payload,
      amount: parsedAmount,
      note: noteInput.trim() || undefined,
    })
    setEditingId(null)
    await flush()
  }

  return (
    <ul className="space-y-2" aria-label="Gastos pendientes de sincronizar">
      {entries.map((entry) => {
        const isEditing = editingId === entry.clientId
        return (
          <li
            key={entry.clientId}
            className="border border-ritual-border bg-ritual-surface px-4 py-3 font-body text-sm text-ritual-bone"
          >
            <p>
              {formatARS(entry.payload.amount)} · {entry.payload.category}
              {entry.payload.note ? ` · ${entry.payload.note}` : ''}
            </p>
            {entry.status === 'pending' ? (
              <p className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text mt-1">
                Pendiente de sincronizar
              </p>
            ) : (
              <div className="mt-2 space-y-2">
                <p role="alert" className="text-ritual-red-hover">
                  No se pudo sincronizar: {entry.error}
                </p>
                {isEditing ? (
                  <form
                    className="space-y-2"
                    onSubmit={(e) => {
                      e.preventDefault()
                      void saveAndRetry(entry.clientId, entry.payload)
                    }}
                  >
                    <div className="flex flex-wrap gap-2">
                      <label className="flex flex-col text-xs text-ritual-gray-text">
                        Monto
                        <input
                          type="number"
                          min="1"
                          step="any"
                          value={amountInput}
                          onChange={(e) => setAmountInput(e.target.value)}
                          className="mt-1 border border-ritual-border bg-ritual-bg px-2 py-1 text-sm text-ritual-bone"
                        />
                      </label>
                      <label className="flex flex-col text-xs text-ritual-gray-text">
                        Nota
                        <input
                          type="text"
                          value={noteInput}
                          onChange={(e) => setNoteInput(e.target.value)}
                          className="mt-1 border border-ritual-border bg-ritual-bg px-2 py-1 text-sm text-ritual-bone"
                        />
                      </label>
                    </div>
                    <div className="flex gap-2">
                      <Button type="submit" variant="secondary" className="px-4 py-2">
                        Guardar y reintentar
                      </Button>
                      <Button type="button" variant="secondary" className="px-4 py-2" onClick={() => setEditingId(null)}>
                        Cancelar
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="flex gap-3">
                    <Button
                      type="button"
                      variant="secondary"
                      className="px-4 py-2"
                      onClick={() => startEdit(entry.clientId, entry.payload.amount, entry.payload.note)}
                    >
                      Editar
                    </Button>
                    <Button type="button" variant="secondary" className="px-4 py-2" onClick={() => retry(entry.clientId)}>
                      Reintentar
                    </Button>
                    <Button type="button" variant="secondary" className="px-4 py-2" onClick={() => removeEntry(entry.clientId)}>
                      Descartar
                    </Button>
                  </div>
                )}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
