'use client'

import { useEffect, useState, useTransition } from 'react'
import {
  uploadTicketPass,
  saveTicketDetails,
  removeTicketPass,
  type TicketPass,
} from '@/src/domains/events/ticket-actions'
import { TicketFullscreenModal } from './TicketFullscreenModal'

interface TicketWalletCardProps {
  eventId: string
  eventName: string
  eventDate: string
  venueName?: string | null
  zone?: string | null
  initialTicket: TicketPass | null
}

const CACHE_KEY_PREFIX = 'ritual:ticket:'

interface CachedTicket {
  fileUrl: string | null
  mimeType: string | null
  qrPayload: string | null
  seatDetails: string | null
}

export function TicketWalletCard({
  eventId,
  eventName,
  eventDate,
  venueName,
  zone,
  initialTicket,
}: TicketWalletCardProps) {
  const [ticket, setTicket] = useState<TicketPass | null>(initialTicket)
  const [cachedOffline, setCachedOffline] = useState<CachedTicket | null>(() => {
    if (typeof window === 'undefined') return null
    try {
      const raw = localStorage.getItem(`${CACHE_KEY_PREFIX}${eventId}`)
      return raw ? (JSON.parse(raw) as CachedTicket) : null
    } catch {
      return null
    }
  })
  const [seatDetails, setSeatDetails] = useState(initialTicket?.seatDetails ?? '')
  const [fullscreenOpen, setFullscreenOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  // Keep offline cache updated when a signed URL or QR payload is available.
  useEffect(() => {
    if (!ticket?.signedUrl && !ticket?.qrPayload) return
    const key = `${CACHE_KEY_PREFIX}${eventId}`
    try {
      const payload: CachedTicket = {
        fileUrl: ticket.signedUrl,
        mimeType: ticket.mimeType,
        qrPayload: ticket.qrPayload,
        seatDetails: ticket.seatDetails,
      }
      localStorage.setItem(key, JSON.stringify(payload))
    } catch {
      // Ignore storage quota or private-browsing errors.
    }
  }, [eventId, ticket])

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    setError(null)
    const formData = new FormData()
    formData.append('file', file)
    if (seatDetails.trim()) {
      formData.append('seatDetails', seatDetails.trim())
    }

    startTransition(async () => {
      const result = await uploadTicketPass(eventId, formData)
      if (result.error) {
        setError(result.error)
        return
      }
      if (result.ticket) {
        setTicket(result.ticket)
      }
    })
  }

  function handleDetailsBlur() {
    if (!ticket) return
    const trimmed = seatDetails.trim() || null
    if (trimmed === (ticket.seatDetails ?? null)) return

    setError(null)
    startTransition(async () => {
      const result = await saveTicketDetails(eventId, { seatDetails: trimmed })
      if (result.error) {
        setError(result.error)
      } else {
        setTicket((prev) => (prev ? { ...prev, seatDetails: trimmed } : prev))
      }
    })
  }

  function handleRemove() {
    setError(null)
    startTransition(async () => {
      const result = await removeTicketPass(eventId)
      if (result.error) {
        setError(result.error)
        return
      }
      setTicket(null)
      setCachedOffline(null)
      try {
        localStorage.removeItem(`${CACHE_KEY_PREFIX}${eventId}`)
      } catch {
        // Ignore storage errors.
      }
    })
  }

  const effectiveUrl = ticket?.signedUrl ?? cachedOffline?.fileUrl ?? null
  const effectiveMime = ticket?.mimeType ?? cachedOffline?.mimeType ?? null
  const effectiveQr = ticket?.qrPayload ?? cachedOffline?.qrPayload ?? null
  const effectiveDetails = ticket?.seatDetails ?? cachedOffline?.seatDetails ?? null
  const hasPass = Boolean(effectiveUrl || effectiveQr)

  return (
    <div className="mt-4 border border-ritual-border bg-ritual-panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-label text-ritual-micro uppercase tracking-[0.14em] text-ritual-gray-text">
            Tu entrada privada
          </p>
          <p className="mt-0.5 font-body text-xs text-ritual-gray-light-3">
            Solo vos podés verla. Guardala acá para mostrarla en la puerta.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasPass && (
            <button
              type="button"
              onClick={() => setFullscreenOpen(true)}
              className="bg-ritual-bone px-3 py-2 font-label text-ritual-micro uppercase tracking-[0.14em] text-ritual-black hover:bg-white transition-colors focus:outline-none focus:ring-2 focus:ring-ritual-red"
            >
              Abrir entrada en pantalla completa
            </button>
          )}

          <label className="cursor-pointer border border-ritual-border px-3 py-2 font-label text-ritual-micro uppercase tracking-[0.14em] text-ritual-bone hover:bg-ritual-surface transition-colors">
            {hasPass ? 'Reemplazar archivo' : 'Subir entrada (QR o PDF)'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf"
              aria-label="Subir entrada"
              disabled={isPending}
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>

          {ticket && (
            <button
              type="button"
              disabled={isPending}
              onClick={handleRemove}
              className="border border-ritual-border px-3 py-2 font-label text-ritual-micro uppercase tracking-[0.14em] text-ritual-gray-text hover:text-ritual-red-hover transition-colors disabled:opacity-50"
            >
              Quitar
            </button>
          )}
        </div>
      </div>

      {hasPass && (
        <div className="mt-3">
          <input
            type="text"
            aria-label="Detalles de ubicación o puerta"
            placeholder="Puerta, fila, asiento o código de orden (opcional)"
            value={seatDetails}
            disabled={isPending}
            onChange={(e) => setSeatDetails(e.target.value)}
            onBlur={handleDetailsBlur}
            className="w-full border border-ritual-border bg-ritual-black px-3 py-2 font-body text-xs text-ritual-bone placeholder:text-ritual-gray-text focus:border-ritual-red focus:outline-none"
          />
        </div>
      )}

      {error && (
        <p role="alert" className="mt-2 font-label text-xs text-ritual-red-hover">
          {error}
        </p>
      )}

      <TicketFullscreenModal
        open={fullscreenOpen}
        onClose={() => setFullscreenOpen(false)}
        eventName={eventName}
        eventDate={eventDate}
        venueName={venueName}
        zone={zone}
        seatDetails={effectiveDetails}
        qrPayload={effectiveQr}
        fileUrl={effectiveUrl}
        mimeType={effectiveMime}
      />
    </div>
  )
}
