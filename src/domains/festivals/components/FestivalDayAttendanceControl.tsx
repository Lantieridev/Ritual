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

const RemoveAttendanceMutation = gql`
  mutation RemoveAttendance($eventId: ID!) {
    removeAttendance(eventId: $eventId) { error }
  }
`

const SetTicketMutation = gql`
  mutation SetTicket($eventId: ID!, $hasTicket: Boolean!) {
    setTicket(eventId: $eventId, hasTicket: $hasTicket) { error }
  }
`
import { allowedStatuses, statusLabel } from '@/src/domains/events/attendance-rules'

interface FestivalDayAttendanceControlProps {
    eventId: string
    eventDate: string
    initialStatus?: AttendanceStatus | null
    initialHasTicket?: boolean
    ticketMode: 'pass' | 'day' | 'both'
    hasPass: boolean
}

export function FestivalDayAttendanceControl({
    eventId,
    eventDate,
    initialStatus = null,
    initialHasTicket = false,
    ticketMode,
    hasPass,
}: FestivalDayAttendanceControlProps) {
    const [status, setStatus] = useState<AttendanceStatus | null>(initialStatus)
    const [hasTicket, setHasTicket] = useState(initialHasTicket)
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    const [, setAttendanceStatus] = useMutation(SetAttendanceStatusMutation)
    const [, removeAttendance] = useMutation(RemoveAttendanceMutation)
    const [, setTicket] = useMutation(SetTicketMutation)

    const allowed = allowedStatuses(eventDate)
    const canHaveTicket = status === 'going' || status === 'went'

    function handleStatusClick(next: AttendanceStatus) {
        const prev = status
        const isRemoving = prev === next
        setStatus(isRemoving ? null : next)
        if (isRemoving) setHasTicket(false)
        setError(null)

        startTransition(async () => {
            const res = isRemoving
                ? unwrapMutation(
                      await removeAttendance({ eventId }),
                      'removeAttendance',
                      'No se pudo actualizar la asistencia.'
                  )
                : unwrapMutation(
                      await setAttendanceStatus({ eventId, status: next }),
                      'setAttendanceStatus',
                      'No se pudo actualizar la asistencia.'
                  )

            if (res.error) {
                setStatus(prev)
                setError(res.error)
            }
        })
    }

    function handleTicketToggle() {
        const prev = hasTicket
        const next = !prev
        setHasTicket(next)
        setError(null)

        startTransition(async () => {
            const res = unwrapMutation(
                await setTicket({ eventId, hasTicket: next }),
                'setTicket',
                'No se pudo actualizar la entrada.'
            )
            if (res.error) {
                setHasTicket(prev)
                setError(res.error)
            }
        })
    }

    return (
        <div className="flex flex-wrap items-center gap-2">
            {allowed.map((s) => {
                const active = status === s
                return (
                    <button
                        key={s}
                        type="button"
                        disabled={isPending}
                        onClick={() => handleStatusClick(s)}
                        aria-pressed={active}
                        className={`px-3 py-1.5 font-label text-ritual-micro tracking-[0.08em] uppercase border transition-colors disabled:opacity-50 ${
                            active
                                ? 'border-ritual-red bg-ritual-red text-ritual-bone'
                                : 'border-ritual-border bg-ritual-surface text-ritual-gray-light-3 hover:border-ritual-border-2'
                        }`}
                    >
                        {statusLabel(s, eventDate)}
                    </button>
                )
            })}

            {canHaveTicket && (
                hasPass ? (
                    <span className="px-2.5 py-1 font-label text-ritual-micro uppercase border border-ritual-border-2 bg-ritual-surface-high text-ritual-bone">
                        Abono
                    </span>
                ) : ticketMode !== 'pass' ? (
                    <button
                        type="button"
                        disabled={isPending}
                        onClick={handleTicketToggle}
                        aria-pressed={hasTicket}
                        className={`px-3 py-1.5 font-label text-ritual-micro tracking-[0.08em] uppercase border transition-colors disabled:opacity-50 ${
                            hasTicket
                                ? 'border-ritual-border-2 bg-ritual-surface-high text-ritual-bone'
                                : 'border-ritual-border bg-ritual-surface text-ritual-gray-text hover:border-ritual-border-2'
                        }`}
                    >
                        Tengo entrada
                    </button>
                ) : null
            )}

            {error && (
                <p role="alert" className="text-xs text-ritual-red">
                    {error}
                </p>
            )}
        </div>
    )
}
