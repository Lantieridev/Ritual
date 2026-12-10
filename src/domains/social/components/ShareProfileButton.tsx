'use client'

import { useState } from 'react'

interface ShareProfileButtonProps {
  username: string
  label?: string
}

export function ShareProfileButton({ username, label = 'Compartir perfil' }: ShareProfileButtonProps) {
  const [copied, setCopied] = useState(false)

  async function handleShare() {
    const url = `${window.location.origin}/u/${encodeURIComponent(username)}`
    const title = `@${username} en RITUAL`

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, url })
        return
      } catch {
        // User cancelled or share failed; fall through to clipboard.
      }
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(url)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      } catch {
        // Ignore clipboard errors.
      }
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      className="inline-flex items-center gap-2 border border-ritual-border px-4 py-2 font-label text-ritual-micro tracking-[0.16em] uppercase text-ritual-bone hover:border-ritual-red transition-colors"
    >
      {copied ? 'Link copiado' : label}
    </button>
  )
}
