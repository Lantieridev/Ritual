import { cache } from 'react'
import { getCurrentUserId } from '@/src/core/auth/session'
import { createClient } from '@/src/core/lib/supabase/server'
import { validateUUID, validateDate, sanitizeText, sanitizeError, escapeLikeWildcards } from '@/src/core/lib/validation'
import type { ActionResult, ExpenseCreateInput, ExpenseUpdateInput } from '@/src/core/types'
import {
  getExpenses,
  getExpenseById,
  getExpensesForEvent,
  getExpensesForFestival,
  getExpensesSummary,
  getVenueArtistSpendEstimate,
  getExpenseSplitsBatch,
} from './data'
import type { ExpenseSummary, VenueArtistSpendEstimate, ExpenseSplitUser } from './data'
import { listEvents } from '@/src/domains/events/service'
import { buildDemoData, getDemoExpenseSummary, getDemoSpendEstimate, isDemoId } from '@/src/domains/demo/data'
import type { Expense, EventWithRelations } from '@/src/core/types'
import { EXPENSES_AUTH_REQUIRED_MESSAGE, EXPENSES_TRANSIENT_ERROR_MESSAGE } from './messages'
import { normalizeCurrency } from './currencies'

export type { ExpenseSummary, VenueArtistSpendEstimate, ExpenseSplitUser }

/**
 * Use-case / application-service layer for the expenses domain.
 *
 * Server Components (app/expenses/**, app/wrapped, app/events/[id]) and the
 * GraphQL resolver (src/graphql/expenses.ts) call through here instead of
 * importing ./data directly — see issue #25. This is the seam: swapping the
 * data source or schema later (moving off Supabase, renaming a column) only
 * requires changes in data.ts and here, never in a page component or the
 * GraphQL layer.
 *
 * Mutations are deliberately NOT wrapped here — actions.ts already plays
 * that role for writes: it validates input, returns the shared
 * `ActionResult<T>` shape, and its redirect-free core functions
 * (insertExpense/modifyExpense/removeExpense) are already reused as-is by
 * both the Server Actions and the GraphQL mutations. Adding another
 * pass-through layer in front of it would duplicate that seam, not
 * strengthen it, so the write side is intentionally left alone.
 */

/** Lists the current user's expenses, most recent first. */
export async function listExpenses(userId: string | null): Promise<Expense[]> {
  if (userId === null) return buildDemoData().expenses
  return getExpenses(userId)
}

/** Finds one expense by id, scoped to its owner. */
export async function findExpenseById(id: string, userId: string | null): Promise<Expense | null> {
  if (userId === null) {
    if (!isDemoId(id)) return null
    return buildDemoData().expenses.find((expense) => expense.id === id) ?? null
  }
  return getExpenseById(id, userId)
}

/** Lists the expenses linked to a specific event, scoped to the given user. */
export async function listExpensesForEvent(eventId: string, userId: string | null): Promise<Expense[]> {
  if (userId === null) return buildDemoData().expenses.filter((expense) => expense.event_id === eventId)
  return getExpensesForEvent(eventId, userId)
}

/** Lists the user's expenses attached to a whole festival (#13). */
export async function listExpensesForFestival(festivalId: string, userId: string | null): Promise<Expense[]> {
  if (userId === null) return []
  return getExpensesForFestival(festivalId, userId)
}

/**
 * Aggregates total/by-category/by-year figures for the current user.
 *
 * Wrapped in React's `cache()` as a precaution, not because anything needs
 * it today: no current caller invokes it twice in one request (`/profile`
 * asks for it once, in a top-level `Promise.all`). Same criterion as
 * `listMyEvents` in coleccion-mobile's D-7, where two separate trees really
 * did call it — here it only guards against a future component asking again
 * within the same request. Memoization is per request, never across
 * sessions.
 */
export const summarizeExpenses = cache(async function summarizeExpenses(userId: string | null): Promise<ExpenseSummary> {
  if (userId === null) return getDemoExpenseSummary()
  return getExpensesSummary(userId)
})

/**
 * Event options for the expense form's "recital asociado" picker. Cross-domain
 * read through events/service.ts — not a write or a schema change — so it's
 * exposed here rather than forcing app/expenses/nuevo and
 * app/expenses/[id]/editar to reach into another domain's service directly.
 */
export async function listEventOptionsForExpensePicker(): Promise<EventWithRelations[]> {
  return listEvents()
}

/**
 * Issue #7's "soft suggestion": what the user tends to spend at this event's
 * venue or with this event's artists, based on their own past expenses —
 * purely informational, never a limit. Extracts venue_id/artist ids from the
 * already-loaded event so the event page doesn't need to know the shape of
 * that lookup, matching listEventOptionsForExpensePicker's role above.
 */
export async function estimateSpendForEvent(
  event: EventWithRelations,
  userId: string | null
): Promise<VenueArtistSpendEstimate | null> {
  if (userId === null && isDemoId(event.id)) return getDemoSpendEstimate()
  const artistIds = (event.lineups ?? []).map((row) => row.artists.id)
  return getVenueArtistSpendEstimate(userId, event.venue_id, artistIds, event.id)
}


const MAX_NOTE_LENGTH = 500
const MAX_CATEGORY_LENGTH = 100
const MAX_AMOUNT = 10_000_000

async function requireUserId() {
  const id = await getCurrentUserId()
  if (!id) {
    return {
      error: EXPENSES_AUTH_REQUIRED_MESSAGE,
    }
  }
  return { userId: id } as const
}

function validateAmount(amount: number): string | null {
  if (!Number.isFinite(amount) || amount <= 0) return 'El monto debe ser mayor a 0.'
  if (amount > MAX_AMOUNT) return `El monto no puede superar ${MAX_AMOUNT.toLocaleString('es-AR')}.`
  return null
}

const EXPENSE_NOT_FOUND_ERROR = 'No se encontró el gasto o no tenés permiso para modificarlo.'

export async function insertExpense(formData: ExpenseCreateInput): Promise<ActionResult<{ id?: string }>> {
  const r = await requireUserId()
  if ('error' in r) return r

  const amount = Number(formData.amount)
  const amountErr = validateAmount(amount)
  if (amountErr) return { error: amountErr }

  const category = sanitizeText(formData.category, MAX_CATEGORY_LENGTH)
  if (!category) return { error: 'La categoría es obligatoria.' }

  const dateErr = validateDate(formData.date)
  if (dateErr) return { error: dateErr }

  if (formData.event_id) {
    const eventIdErr = validateUUID(formData.event_id, 'Evento')
    if (eventIdErr) return { error: eventIdErr }
  }

  if (formData.festival_id) {
    const festivalIdErr = validateUUID(formData.festival_id, 'Festival')
    if (festivalIdErr) return { error: festivalIdErr }
    if (formData.event_id) return { error: 'Un gasto va a un día o al festival completo, no a los dos.' }
  }

  if (formData.client_id) {
    const clientIdErr = validateUUID(formData.client_id, 'Cliente')
    if (clientIdErr) return { error: clientIdErr }
  }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('expenses')
    .insert({
      user_id: r.userId,
      amount,
      currency: normalizeCurrency((formData as { currency?: string }).currency),
      category,
      note: sanitizeText(formData.note, MAX_NOTE_LENGTH),
      event_id: formData.event_id || null,
      // Only sent when set, so creating a normal expense never touches a column the DB might not have yet.
      ...(formData.festival_id ? { festival_id: formData.festival_id } : {}),
      date: formData.date,
      ...(formData.client_id ? { client_id: formData.client_id } : {}),
    })
    .select('id')
    .single()
  if (error) {
    // A retried offline sync: this client_id already produced a row, so hand
    // back its id instead of a duplicate (or an error the user can't act on).
    if (error.code === '23505' && formData.client_id) {
      const { data: existing, error: lookupError } = await supabase
        .from('expenses')
        .select('id')
        .eq('user_id', r.userId)
        .eq('client_id', formData.client_id)
        .single()
      if (existing) return { id: existing.id }
      if (lookupError && lookupError.code !== 'PGRST116') {
        console.error('Error al verificar gasto existente:', {
          code: lookupError.code,
          message: lookupError.message,
        })
        if (isTransientLookupError(lookupError)) {
          return { error: EXPENSES_TRANSIENT_ERROR_MESSAGE }
        }
      }
    }
    return { error: sanitizeError(error) }
  }
  return { id: data.id }
}

/**
 * True when a Postgrest lookup error indicates a transient connectivity,
 * timeout, or 5xx failure rather than a permanent RLS/query error.
 */
function isTransientLookupError(error: { code?: string; status?: number }): boolean {
  if (typeof error.status === 'number' && (error.status >= 500 || error.status === 408 || error.status === 429)) {
    return true
  }
  const code = error.code
  if (!code) return true
  return (
    code.startsWith('08') ||
    code.startsWith('53') ||
    code.startsWith('57') ||
    code === 'PGRST000' ||
    code === 'PGRST001' ||
    code === 'PGRST003'
  )
}

export async function modifyExpense(
  id: string,
  formData: ExpenseUpdateInput
): Promise<ActionResult<{ noChanges?: boolean }>> {
  const r = await requireUserId()
  if ('error' in r) return r

  const idErr = validateUUID(id, 'Gasto')
  if (idErr) return { error: idErr }

  if (formData.amount !== undefined) {
    const amountErr = validateAmount(Number(formData.amount))
    if (amountErr) return { error: amountErr }
  }

  if (formData.event_id) {
    const eventIdErr = validateUUID(formData.event_id, 'Evento')
    if (eventIdErr) return { error: eventIdErr }
  }

  if (formData.date !== undefined) {
    const dateErr = validateDate(formData.date)
    if (dateErr) return { error: dateErr }
  }

  const payload: Record<string, unknown> = {}
  if (formData.amount !== undefined) payload.amount = Number(formData.amount)
  if (formData.category !== undefined) payload.category = sanitizeText(formData.category, MAX_CATEGORY_LENGTH)
  if (formData.note !== undefined) payload.note = sanitizeText(formData.note, MAX_NOTE_LENGTH)
  if (formData.event_id !== undefined) payload.event_id = formData.event_id || null
  if (formData.date !== undefined) payload.date = formData.date

  if (Object.keys(payload).length === 0) return { noChanges: true }

  const supabase = await createClient()
  const { data: updated, error } = await supabase
    .from('expenses')
    .update(payload)
    .eq('id', id)
    .eq('user_id', r.userId)
    .select('id')
  if (error) {
    return { error: sanitizeError(error) }
  }
  if (!updated?.length) return { error: EXPENSE_NOT_FOUND_ERROR }
  return {}
}

export async function removeExpense(id: string): Promise<ActionResult> {
  const r = await requireUserId()
  if ('error' in r) return r

  const idErr = validateUUID(id, 'Gasto')
  if (idErr) return { error: idErr }

  const supabase = await createClient()
  const { data: deleted, error } = await supabase
    .from('expenses')
    .delete()
    .eq('id', id)
    .eq('user_id', r.userId)
    .select('id')
  if (error) {
    return { error: sanitizeError(error) }
  }
  if (!deleted?.length) return { error: EXPENSE_NOT_FOUND_ERROR }
  return {}
}

/** Tageados de un gasto — issue #58. */
export async function listExpenseSplitsBatch(expenseIds: readonly string[]): Promise<ExpenseSplitUser[][]> {
  if (expenseIds.every(isDemoId)) return expenseIds.map(() => [])
  return getExpenseSplitsBatch(expenseIds)
}

/**
 * Comparte un gasto con otro usuario de Ritual, por username. Sólo el dueño
 * del gasto puede hacerlo (RLS lo exige igual, esto es la validación de
 * negocio con mensaje entendible en vez de dejar que RLS tire un 42501
 * genérico). Requiere que el gasto esté atado a un evento —splits sin
 * evento no tienen con qué validar que el tageado "estuvo ahí"— y que el
 * tageado tenga attendance en ese mismo evento (issue #58: "no invitar
 * externos sin cuenta").
 */
export async function addExpenseSplit(
  expenseId: string,
  username: string
): Promise<ActionResult<{ userId?: string; username?: string }>> {
  const r = await requireUserId()
  if ('error' in r) return r

  const cleanUsername = sanitizeText(username, 50)
  if (!cleanUsername) return { error: 'Ingresá un nombre de usuario.' }

  const supabase = await createClient()

  const { data: expense, error: expenseError } = await supabase
    .from('expenses')
    .select('id, user_id, event_id')
    .eq('id', expenseId)
    .single()
  if (expenseError || !expense) return { error: 'No se encontró el gasto.' }
  if (expense.user_id !== r.userId) return { error: 'Sólo quien cargó el gasto puede compartirlo.' }
  if (!expense.event_id) return { error: 'Sólo se pueden compartir gastos atados a un show.' }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, username')
    .ilike('username', escapeLikeWildcards(cleanUsername))
    .maybeSingle()
  if (profileError || !profile) return { error: `No existe ningún usuario "${cleanUsername}".` }
  if (profile.id === r.userId) return { error: 'No podés compartir un gasto con vos mismo.' }

  const { data: attends, error: attendsError } = await supabase.rpc('user_attends_event', {
    check_event_id: expense.event_id,
    check_user_id: profile.id,
  })
  if (attendsError || !attends) {
    return { error: `"${cleanUsername}" no tiene marcada su asistencia a este show.` }
  }

  const { error } = await supabase
    .from('expense_splits')
    .insert({ expense_id: expenseId, user_id: profile.id })
  if (error) {
    if (error.code === '23505') return { error: `Ya está compartido con "${cleanUsername}".`, errorCode: 'CONFLICT' }
    return { error: sanitizeError(error) }
  }
  return { userId: profile.id, username: profile.username ?? undefined }
}

export async function removeExpenseSplit(expenseId: string, userId: string): Promise<ActionResult> {
  const r = await requireUserId()
  if ('error' in r) return r

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('expense_splits')
    .delete()
    .eq('expense_id', expenseId)
    .eq('user_id', userId)
    .select('id')
  if (error) return { error: sanitizeError(error) }
  if (!data || data.length === 0) return { error: 'No se pudo sacar el gasto compartido.' }
  return {}
}
