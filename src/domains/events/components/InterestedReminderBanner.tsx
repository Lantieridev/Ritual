'use client'

import { useState, useTransition } from 'react'
import { useMutation, gql } from 'urql'
import { unwrapMutation } from '@/src/graphql/mutation-result'
import type { AttendanceStatus } from '@/src/domains/events/attendance-actions'

const SetAttendanceStatusMutation = gql`
  mutation SetAttendanceStatus($eventId: ID!, $status: AttendanceStatus!) {
    setAttendanceStatus(eventId: $eventId, status: $status) { error }
  }
`

export interface ReminderEvent {
  id: string
  name: string
  date: string
  daysLeft: number
}

interface InterestedReminderBannerProps {
  events: ReminderEvent[]
}

const DISMISS_PREFIX = 'ritual:interested-reminder-dismissed:'

export function InterestedReminderBanner({ events }: InterestedReminderBannerProps) {
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>(() => {
    if (typeof window === 'undefined') return {}
    const initial: Record<string, boolean> = {}
    for (const ev of events) {
      if (window.sessionStorage.getItem(`${DISMISS_PREFIX}${ev.id}`) === '1') {
        initial[ev.id] = true
      }
    }
    return initial
  })
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const [, setAttendanceStatus] = useMutation(SetAttendanceStatusMutation)

  const activeEvent = events.find((ev) => !dismissedIds[ev.id])
  if (!activeEvent) return null

  function dismissForSession(id: string) {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(`${DISMISS_PREFIX}${id}`, '1')
    }
    setDismissedIds((prev) => ({ ...prev, [id]: true }))
  }

  function handleDecision(id: string, status: AttendanceStatus) {
    if (pendingId) return
    setPendingId(id)
    setError(null)
    startTransition(async () => {
      const result = unwrapMutation(
        await setAttendanceStatus({ eventId: id, status }),
        'setAttendanceStatus',
        'No se pudo actualizar la asistencia.'
      )
      if (result.error) {
        setError(result.error)
      } else {
        dismissForSession(id)
      }
      setPendingId(null)
    })
  }


  const whenLabel =
    activeEvent.daysLeft === 0
      ? 'Hoy'
      : activeEvent.daysLeft === 1
        ? 'Mañana'
        : `En ${activeEvent.daysLeft} días`

  return (
    <section
      aria-label="Recordatorio de show interesado"
      className="mb-6 border border-ritual-border-subtle bg-ritual-surface/60 p-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-label text-ritual-micro uppercase tracking-[0.16em] text-ritual-gray-text">
            {whenLabel} · ¿Ya sabés si vas?
          </p>
          <p className="text-sm font-medium text-ritual-bone">{activeEvent.name}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={pendingId === activeEvent.id}
            onClick={() => handleDecision(activeEvent.id, 'going')}
            className="border border-ritual-red bg-ritual-red/15 px-3 py-1.5 font-label text-ritual-micro uppercase tracking-[0.14em] text-ritual-bone hover:bg-ritual-red/25 transition-colors"
          >
            Voy
          </button>
          <button
            type="button"
            disabled={pendingId === activeEvent.id}
            onClick={() => handleDecision(activeEvent.id, 'missed')}
            className="border border-ritual-border-subtle px-3 py-1.5 font-label text-ritual-micro uppercase tracking-[0.14em] text-ritual-gray-text hover:text-ritual-bone transition-colors"
          >
            No voy
          </button>
          <button
            type="button"
            disabled={pendingId === activeEvent.id}
            onClick={() => dismissForSession(activeEvent.id)}
            className="px-2 py-1.5 font-label text-ritual-micro uppercase tracking-[0.14em] text-ritual-gray-text hover:text-ritual-bone transition-colors"
          >
            Sigo viendo
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-2 text-xs text-ritual-red">
          {error}
        </p>
      )}
    </section>
  )
}
