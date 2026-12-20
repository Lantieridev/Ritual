'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useMutation } from 'urql'
import { unwrapMutation } from '@/src/graphql/mutation-result'
import { Button, FormField, inputClass, Combobox, type ComboboxOption } from '@/src/core/components/ui'
import { routes } from '@/src/core/lib/routes'
import { combineDateAndTime, eventTimeOfDay, isTimeKnown, toDateOnly } from '@/src/core/lib/dates'
import { EXPENSE_CATEGORIES } from '@/src/domains/expenses/categories'
import { useCreateExpense } from '@/src/domains/expenses/offline/use-create-expense'
import type { Venue, EventWithRelations, Artist } from '@/src/core/types'
import { LineupField } from './event-form/LineupField'
import {
  CreateEventMutation,
  FindOrCreateVenueMutation,
  SaveMemoryMutation,
  SetAttendanceStatusMutation,
  UpdateEventMutation,
} from './event-form/mutations'
import { useLineup } from './event-form/useLineup'
import { WentFields } from './event-form/WentFields'

interface EventFormProps {
  venues: Venue[]
  artists: Artist[]
  /** Presente sólo al editar; sin él el form está en modo alta. */
  event?: EventWithRelations
}

function toOption(v: { id: string; name: string; city?: string | null }): ComboboxOption {
  return { id: v.id, label: v.name, sublabel: v.city ?? undefined }
}

export function EventForm({ venues, artists, event }: EventFormProps) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [, findOrCreateVenue] = useMutation(FindOrCreateVenueMutation)
  const [, createEvent] = useMutation(CreateEventMutation)
  const [, updateEvent] = useMutation(UpdateEventMutation)
  const [, setAttendanceStatus] = useMutation(SetAttendanceStatusMutation)
  const [, saveMemory] = useMutation(SaveMemoryMutation)
  const createExpense = useCreateExpense()

  const [venueOptions, setVenueOptions] = useState<ComboboxOption[]>(() => venues.map(toOption))
  const [selectedVenue, setSelectedVenue] = useState<ComboboxOption | null>(() => {
    if (!event?.venue_id) return null
    const v = venues.find((x) => x.id === event.venue_id)
    return v ? toOption(v) : null
  })

  const lineup = useLineup(artists, event)
  const { selectedArtists, b2bLinks } = lineup

  const isEdit = Boolean(event?.id)

  // Campos de "ya fui" — solo tienen sentido al cargar un show, no al editarlo.
  const [rating, setRating] = useState(0)
  const [review, setReview] = useState('')
  const [expenseAmount, setExpenseAmount] = useState('')
  const [expenseCategory, setExpenseCategory] = useState(EXPENSE_CATEGORIES[0].name)

  async function handleCreateVenue(name: string) {
    const result = unwrapMutation<{ id?: string; error?: string }>(
      await findOrCreateVenue({ name }),
      'findOrCreateVenue',
      'No se pudo crear la sede.'
    )
    if (result.error || !result.id) return { error: result.error ?? 'No se pudo crear la sede.' }
    const option: ComboboxOption = { id: result.id, label: name }
    setVenueOptions((prev) => (prev.some((v) => v.id === option.id) ? prev : [...prev, option]))
    return option
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)

    if (!selectedVenue) {
      setError('Tenés que elegir una sede.')
      return
    }

    setIsSubmitting(true)
    const form = e.currentTarget
    const name = (form.elements.namedItem('name') as HTMLInputElement).value
    const dateValue = (form.elements.namedItem('date') as HTMLInputElement).value
    const timeValue = (form.elements.namedItem('time') as HTMLInputElement).value
    const ticket_url = (form.elements.namedItem('ticket_url') as HTMLInputElement).value
    const venue_id = selectedVenue.id
    const artist_ids = selectedArtists.map((a) => a.id)
    // Combina fecha + hora en un solo timestamp — issue #8 (clima exacto por
    // hora): antes solo se guardaba la fecha (medianoche UTC), lo que hacía
    // imposible pedirle a Open-Meteo el clima de la hora real del show.
    // Con la hora vacía se manda la fecha sola: el servicio la guarda como
    // "sin hora" (time_known = false) y el enriquecimiento puede completarla
    // (issue #11).
    const date = timeValue ? combineDateAndTime(dateValue, timeValue) : dateValue

    const b2bGroups = b2bLinks.map((ids) => ({ artistIds: ids }))

    if (isEdit && event) {
      const updated = unwrapMutation(
        await updateEvent({
          id: event.id,
          input: { name, date, venueId: venue_id, artistIds: artist_ids, b2bGroups, ticketUrl: ticket_url },
        }),
        'updateEvent',
        'No se pudo guardar el recital.'
      )
      if (updated.error) {
        setError(updated.error)
        setIsSubmitting(false)
        return
      }
      router.push(routes.events.detail(event.id))
      return
    }

    const created = unwrapMutation<{ id?: string; error?: string }>(
      await createEvent({
        input: { name, date, venueId: venue_id, artistIds: artist_ids, b2bGroups, ticketUrl: ticket_url },
      }),
      'createEvent',
      'No se pudo crear el recital.'
    )
    if (created.error || !created.id) {
      setError(created.error ?? 'No se pudo crear el recital.')
      setIsSubmitting(false)
      return
    }
    const eventId = created.id

    const failedParts: string[] = []

    if (rating > 0 || review.trim()) {
      const attendanceRes = unwrapMutation<{ error?: string }>(
        await setAttendanceStatus({ eventId, status: 'went' }),
        'setAttendanceStatus'
      )
      if (attendanceRes.error) failedParts.push('attendance')

      const memoryRes = unwrapMutation<{ error?: string }>(
        await saveMemory({
          eventId,
          rating: rating > 0 ? rating : undefined,
          review: review.trim() || undefined,
        }),
        'saveMemory'
      )
      if (memoryRes.error) failedParts.push('memory')
    }
    if (expenseAmount && Number(expenseAmount) > 0) {
      // El gasto es un dato de nivel "día", no de hora exacta — usa la fecha
      // sola (dateValue), no el timestamp combinado con hora.
      const expenseOutcome = await createExpense({
        amount: Number(expenseAmount),
        category: expenseCategory,
        eventId,
        date: dateValue,
      })
      if (expenseOutcome.status === 'rejected') {
        failedParts.push('expense')
      }
    }

    const detailUrl =
      failedParts.length > 0
        ? `${routes.events.detail(eventId)}?partial=${failedParts.join(',')}`
        : routes.events.detail(eventId)
    router.push(detailUrl)
  }

  const cancelHref = isEdit && event ? routes.events.detail(event.id) : routes.home

  return (
    <form onSubmit={handleSubmit} className="max-w-xl space-y-6">
      {error && (
        <div role="alert" className="bg-ritual-red/10 border border-ritual-red/30 text-ritual-red-hover px-4 py-3 font-body text-sm">
          {error}
        </div>
      )}
      <FormField label="Nombre del recital" id="name" required>
        <input
          id="name"
          name="name"
          type="text"
          required
          defaultValue={event?.name ?? ''}
          placeholder="Ej: Coldplay en Arena Central"
          className={inputClass}
        />
      </FormField>
      <div className="grid grid-cols-2 gap-4">
        <FormField label="Fecha" id="date" required>
          <input id="date" name="date" type="date" required defaultValue={event?.date ? toDateOnly(event.date) : ''} className={inputClass} />
        </FormField>
        <FormField
          label="Hora"
          id="time"
          hint="Opcional. Si la dejás vacía, Ritual intenta completarla con la hora real del show. Se usa para el clima de esa hora."
        >
          <input
            id="time"
            name="time"
            type="time"
            defaultValue={event?.date && isTimeKnown(event.time_known) ? eventTimeOfDay(event.date) : ''}
            className={inputClass}
          />
        </FormField>
      </div>
      <FormField label="Sede" id="venue-combobox" required>
        {selectedVenue ? (
          <div className="flex items-center justify-between gap-3 border border-ritual-border bg-ritual-surface px-4 py-2.5">
            <span className="font-body text-sm text-ritual-bone truncate">
              {selectedVenue.label}
              {selectedVenue.sublabel && <span className="text-ritual-gray-text"> · {selectedVenue.sublabel}</span>}
            </span>
            <button
              type="button"
              onClick={() => setSelectedVenue(null)}
              className="shrink-0 font-label text-xs text-ritual-gray-text hover:text-ritual-gray-text transition-colors"
            >
              Cambiar
            </button>
          </div>
        ) : (
          <Combobox
            id="venue-combobox"
            options={venueOptions}
            placeholder="Buscar sede o escribir una nueva..."
            onSelect={setSelectedVenue}
            onCreate={handleCreateVenue}
          />
        )}
      </FormField>
      <LineupField lineup={lineup} />
      <FormField
        label="Link de entradas"
        id="ticket_url"
        hint="Opcional — donde se consigan las entradas. No hay búsqueda automática, pegá el link del evento a mano."
      >
        <input
          id="ticket_url"
          name="ticket_url"
          type="url"
          defaultValue={event?.ticket_url ?? ''}
          placeholder="https://..."
          className={inputClass}
        />
      </FormField>

      {!isEdit && (
        <WentFields
          rating={rating}
          onRatingChange={setRating}
          review={review}
          onReviewChange={setReview}
          expenseAmount={expenseAmount}
          onExpenseAmountChange={setExpenseAmount}
          expenseCategory={expenseCategory}
          onExpenseCategoryChange={setExpenseCategory}
        />
      )}

      <div className="flex gap-3 pt-2">
        <Button type="submit" variant="primary" disabled={isSubmitting} className="px-6 py-3">
          {isSubmitting ? 'Guardando...' : isEdit ? 'Guardar cambios' : 'Guardar y generar el talón'}
        </Button>
        <Link href={cancelHref} className="inline-flex items-center justify-center font-label text-ritual-micro tracking-[0.14em] uppercase border border-ritual-border text-ritual-bone hover:border-ritual-border-2 hover:bg-ritual-surface px-6 py-3 transition-colors">
          Cancelar
        </Link>
      </div>
    </form>
  )
}
