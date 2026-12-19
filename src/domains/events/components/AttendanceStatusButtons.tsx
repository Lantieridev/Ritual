'use client'

import { useState, useTransition } from 'react'
import { isPastEvent } from '@/src/core/lib/dates'
import { allowedStatuses, statusLabel } from '@/src/domains/events/attendance-rules'
import { setAttendanceStatus, removeAttendance, setTicket } from '@/src/domains/events/attendance-actions'
import type { AttendanceStatus } from '@/src/domains/events/attendance-actions'
import { LocationCheckinButton } from '@/src/domains/events/components/LocationCheckinButton'

interface StatusButtonProps {
    eventId: string
    currentStatus: AttendanceStatus | null
    eventDate: string
    hasTicket?: boolean
    zone?: string | null
    venueLat?: unknown
    venueLng?: unknown
}

/**
 * Attendance options driven by `allowedStatuses(eventDate)`:
 * - Future: "Me interesa", "Voy", "No voy" (stored as missed)
 * - Past:   "Fui", "No fui"
 * - Show day: "Me interesa", "Voy", "Fui", "No fui"
 */
export function AttendanceStatusButtons({
    eventId,
    currentStatus,
    eventDate,
    hasTicket = false,
    zone = null,
    venueLat = null,
    venueLng = null,
}: StatusButtonProps) {
    const [activeStatus, setActiveStatus] = useState<AttendanceStatus | null>(currentStatus)
    const [ticketOwned, setTicketOwned] = useState<boolean>(hasTicket)
    const [zoneInput, setZoneInput] = useState<string>(zone ?? '')
    const [loadingStatus, setLoadingStatus] = useState<AttendanceStatus | null>(null)
    const [loadingTicket, setLoadingTicket] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [, startTransition] = useTransition()

    const isPast = isPastEvent(eventDate)
    const options = allowedStatuses(eventDate).map((value) => ({
        value,
        label: statusLabel(value, eventDate),
    }))

    function handleSelect(status: AttendanceStatus) {
        if (loadingStatus) return
        const previous = activeStatus
        const isRemoving = activeStatus === status
        setActiveStatus(isRemoving ? null : status)
        setLoadingStatus(status)
        setError(null)
        startTransition(async () => {
            const result = isRemoving
                ? await removeAttendance(eventId)
                : await setAttendanceStatus(eventId, status)
            if (result.error) {
                setActiveStatus(previous)
                setError(result.error)
            }
            setLoadingStatus(null)
        })
    }

    function handleTicketToggle() {
        if (loadingTicket) return
        const previous = ticketOwned
        const next = !ticketOwned
        const normalizedZone = zoneInput.trim() || null
        setTicketOwned(next)
        setLoadingTicket(true)
        setError(null)
        startTransition(async () => {
            const result = await setTicket(eventId, next, normalizedZone)
            if (result.error) {
                setTicketOwned(previous)
                setError(result.error)
            }
            setLoadingTicket(false)
        })
    }

    function handleZoneBlur() {
        if (!ticketOwned || loadingTicket) return
        const normalizedZone = zoneInput.trim() || null
        if (normalizedZone === (zone ?? null)) return
        const previousZone = zone ?? ''
        setLoadingTicket(true)
        setError(null)
        startTransition(async () => {
            const result = await setTicket(eventId, true, normalizedZone)
            if (result.error) {
                setZoneInput(previousZone)
                setError(result.error)
            }
            setLoadingTicket(false)
        })
    }

    const canHaveTicket = !isPast && (activeStatus === 'going' || activeStatus === 'went')

    return (
        <div>
            <div className="flex flex-wrap border border-ritual-border">
                {options.map(({ value, label }) => {
                    const isActive = activeStatus === value
                    return (
                        <button
                            key={value}
                            type="button"
                            disabled={Boolean(loadingStatus)}
                            aria-pressed={isActive}
                            aria-busy={loadingStatus === value}
                            onClick={() => handleSelect(value)}
                            className={`flex-1 px-4 py-3 font-label text-ritual-micro tracking-[0.14em] uppercase transition-all disabled:cursor-not-allowed border-r border-ritual-border last:border-r-0 ${isActive
                                    ? 'bg-ritual-red text-ritual-bone'
                                    : 'text-ritual-gray-text hover:bg-ritual-surface hover:text-ritual-bone'
                                }`}
                        >
                            {label}
                        </button>
                    )
                })}
            </div>

            {canHaveTicket && (
                <div className="mt-3 flex flex-wrap items-center gap-3">
                    <button
                        type="button"
                        disabled={loadingTicket}
                        aria-pressed={ticketOwned}
                        aria-busy={loadingTicket}
                        onClick={handleTicketToggle}
                        className={`px-3 py-2 border font-label text-ritual-micro tracking-[0.14em] uppercase transition-colors disabled:cursor-not-allowed ${ticketOwned
                                ? 'border-ritual-red bg-ritual-red/15 text-ritual-bone'
                                : 'border-ritual-border text-ritual-gray-text hover:text-ritual-bone'
                            }`}
                    >
                        Tengo entrada
                    </button>
                    {ticketOwned && (
                        <input
                            type="text"
                            aria-label="Sector"
                            placeholder="Sector (ej: Campo, Platea)"
                            value={zoneInput}
                            disabled={loadingTicket}
                            onChange={(e) => setZoneInput(e.target.value)}
                            onBlur={handleZoneBlur}
                            className="flex-1 min-w-[180px] border border-ritual-border bg-ritual-black px-3 py-2 font-body text-xs text-ritual-bone placeholder:text-ritual-gray-text focus:border-ritual-red focus:outline-none"
                        />
                    )}
                </div>
            )}

            <LocationCheckinButton
                eventId={eventId}
                eventDate={eventDate}
                venueLat={venueLat}
                venueLng={venueLng}
                currentStatus={activeStatus}
                onStatusChange={setActiveStatus}
            />

            {error && (
                <p role="alert" className="mt-2 font-label text-xs text-ritual-red-hover">
                    {error}
                </p>
            )}

            {/* Warn when saved status does not match the options available for this event's timing */}
            {activeStatus && !options.find((o) => o.value === activeStatus) && (
                <p className="mt-2 font-body text-xs text-ritual-gray-text">
                    {isPast
                        ? `Tenías marcado "${statusLabel(activeStatus, eventDate)}" — ¿finalmente fuiste?`
                        : `Tenías marcado "${statusLabel(activeStatus, eventDate)}" para un show futuro.`}
                </p>
            )}
        </div>
    )
}
