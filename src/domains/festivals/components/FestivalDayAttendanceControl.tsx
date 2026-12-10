'use client'

import { useState, useTransition } from 'react'
import {
    setAttendanceStatus,
    removeAttendance,
    setTicket,
    type AttendanceStatus,
} from '@/src/domains/events/attendance-actions'
import { allowedStatuses } from '@/src/domains/events/attendance-rules'

const STATUS_LABELS: Record<AttendanceStatus, string> = {
    interested: 'Me interesa',
    going: 'Voy',
    went: 'Fui',
    missed: 'No fui',
}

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
                ? await removeAttendance(eventId)
                : await setAttendanceStatus(eventId, next)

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
            const res = await setTicket(eventId, next)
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
                        {STATUS_LABELS[s]}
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
