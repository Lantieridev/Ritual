'use client'

import { useState, useTransition } from 'react'
import {
  setAttendanceStatus,
  removeAttendance,
  type AttendanceStatus,
} from '@/src/domains/events/attendance-actions'
import {
  canOfferLocationCheckin,
  isWithinVenueRadius,
} from '@/src/domains/events/location-checkin'

interface LocationCheckinButtonProps {
  eventId: string
  eventDate: string
  venueLat: unknown
  venueLng: unknown
  currentStatus: AttendanceStatus | null
  onStatusChange?: (status: AttendanceStatus | null) => void
}

export function LocationCheckinButton({
  eventId,
  eventDate,
  venueLat,
  venueLng,
  currentStatus,
  onStatusChange,
}: LocationCheckinButtonProps) {
  const [checkedIn, setCheckedIn] = useState(false)
  const [previousStatus, setPreviousStatus] = useState<AttendanceStatus | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [locating, setLocating] = useState(false)
  const [isPending, startTransition] = useTransition()

  const venueCoords = canOfferLocationCheckin(eventDate, venueLat, venueLng)
  const hasGeolocation = typeof navigator !== 'undefined' && 'geolocation' in navigator

  if (!venueCoords || !hasGeolocation) return null

  function handleCheckin() {
    if (locating || isPending || !venueCoords) return
    setLocating(true)
    setFeedback(null)

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const userCoords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        }

        if (!isWithinVenueRadius(userCoords, venueCoords)) {
          setLocating(false)
          setFeedback('Todavía no estás cerca del venue. Podés marcar "Fui" manualmente.')
          return
        }

        const prev = currentStatus !== 'went' ? currentStatus : null
        startTransition(async () => {
          const result = await setAttendanceStatus(eventId, 'went')
          setLocating(false)
          if (result.error) {
            setFeedback(result.error)
            return
          }
          setPreviousStatus(prev)
          setCheckedIn(true)
          setFeedback('Check-in confirmado: Fui.')
          onStatusChange?.('went')
        })
      },
      (err) => {
        setLocating(false)
        if (err.code === 1) {
          setFeedback('Sin permiso de ubicación. Podés marcar "Fui" manualmente.')
        } else {
          setFeedback('No se pudo obtener tu ubicación. Podés marcar "Fui" manualmente.')
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    )
  }

  function handleUndo() {
    if (isPending) return
    setFeedback(null)
    startTransition(async () => {
      const result = previousStatus
        ? await setAttendanceStatus(eventId, previousStatus)
        : await removeAttendance(eventId)
      if (result.error) {
        setFeedback(result.error)
        return
      }
      setCheckedIn(false)
      onStatusChange?.(previousStatus)
    })
  }

  if (checkedIn && currentStatus === 'went') {
    return (
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleUndo}
          disabled={isPending}
          className="px-3 py-1.5 text-xs font-medium rounded-sm border border-ritual-gray-border bg-ritual-panel text-ritual-bone hover:border-ritual-red focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ritual-red disabled:opacity-50"
        >
          Deshacer check-in
        </button>
        {feedback && (
          <p role="status" className="text-xs text-ritual-gray-text">
            {feedback}
          </p>
        )}
      </div>
    )
  }

  if (currentStatus === 'went') return null

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleCheckin}
        disabled={locating || isPending}
        aria-busy={locating || isPending}
        className="px-3 py-1.5 text-xs font-medium rounded-sm border border-ritual-gray-border bg-ritual-panel text-ritual-bone hover:border-ritual-red focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ritual-red disabled:opacity-50"
      >
        {locating ? 'Verificando ubicación…' : 'Check-in en el venue'}
      </button>
      {feedback && (
        <p role="status" className="text-xs text-ritual-gray-text">
          {feedback}
        </p>
      )}
    </div>
  )
}
