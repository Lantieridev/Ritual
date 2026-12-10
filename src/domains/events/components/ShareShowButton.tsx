'use client'

import { buildWhatsAppShareUrl } from '@/src/domains/events/share'

interface ShareShowButtonProps {
  message: string
  url: string
  title: string
  className?: string
}

/** Shares a show through the native share sheet, falling back to WhatsApp. */
export function ShareShowButton({ message, url, title, className }: ShareShowButtonProps) {
  async function handleShare() {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text: message, url })
      } catch {
        // The user dismissed the share sheet: nothing to do.
      }
      return
    }
    window.open(buildWhatsAppShareUrl(message), '_blank', 'noopener,noreferrer')
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      className={
        className ??
        'font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-bone border border-ritual-border-subtle hover:border-ritual-bone transition-colors px-4 py-1.5 bg-ritual-bg/40 backdrop-blur-sm'
      }
    >
      Compartir
    </button>
  )
}
