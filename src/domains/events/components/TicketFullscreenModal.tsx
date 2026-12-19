'use client'

import { useEffect } from 'react'

interface TicketFullscreenModalProps {
  open: boolean
  onClose: () => void
  eventName: string
  eventDate: string
  venueName?: string | null
  zone?: string | null
  seatDetails?: string | null
  qrPayload?: string | null
  fileUrl?: string | null
  mimeType?: string | null
}

/**
 * Bright, high-contrast full-screen ticket pass for reliable QR/barcode scanning at the door.
 * Requests a screen wake lock while open when supported by the browser.
 */
export function TicketFullscreenModal({
  open,
  onClose,
  eventName,
  eventDate,
  venueName,
  zone,
  seatDetails,
  qrPayload,
  fileUrl,
  mimeType,
}: TicketFullscreenModalProps) {
  useEffect(() => {
    if (!open) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)

    let wakeLock: { release?: () => Promise<void> } | null = null
    if (typeof navigator !== 'undefined' && 'wakeLock' in navigator) {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> }
      }
      nav.wakeLock?.request('screen').then((sentinel) => {
        wakeLock = sentinel
      }).catch(() => {
        // Wake lock is best-effort; ignore permission/battery-saver rejections.
      })
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      wakeLock?.release?.().catch(() => {})
    }
  }, [open, onClose])

  if (!open) return null

  const isPdf = mimeType === 'application/pdf'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Entrada para ${eventName}`}
      className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-white text-black p-6 overflow-y-auto"
    >
      <div className="w-full max-w-md flex items-center justify-between border-b border-neutral-200 pb-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-widest text-neutral-500">
            {eventDate}{venueName ? ` · ${venueName}` : ''}
          </p>
          <h2 className="text-xl font-bold uppercase tracking-tight text-black truncate">
            {eventName}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar pantalla completa"
          className="ml-4 shrink-0 rounded border border-neutral-300 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-black hover:bg-neutral-100 focus:outline-none focus:ring-2 focus:ring-black"
        >
          Cerrar
        </button>
      </div>

      <div className="my-6 flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4">
        {fileUrl && !isPdf && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={fileUrl}
            alt={`Código QR de entrada para ${eventName}`}
            className="max-h-[60vh] w-auto max-w-full rounded border border-neutral-200 object-contain bg-white p-2"
          />
        )}

        {fileUrl && isPdf && (
          <div className="flex flex-col items-center gap-3 rounded border border-neutral-300 bg-neutral-50 p-6 text-center">
            <p className="text-sm font-medium text-neutral-800">
              Entrada en PDF lista para mostrar
            </p>
            <a
              href={fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded bg-black px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-neutral-800 focus:outline-none focus:ring-2 focus:ring-black"
            >
              Abrir PDF
            </a>
          </div>
        )}

        {qrPayload && (
          <div className="w-full rounded border border-neutral-200 bg-neutral-50 px-4 py-3 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-neutral-500">
              Código
            </p>
            <p className="mt-1 font-mono text-sm font-semibold text-black break-all">
              {qrPayload}
            </p>
          </div>
        )}
      </div>

      <div className="w-full max-w-md border-t border-neutral-200 pt-4 text-center text-xs text-neutral-600">
        {zone && <span className="font-semibold text-black">{zone}</span>}
        {zone && seatDetails && <span> · </span>}
        {seatDetails && <span>{seatDetails}</span>}
        {!zone && !seatDetails && <span>Subí el brillo al máximo en la puerta</span>}
      </div>
    </div>
  )
}
