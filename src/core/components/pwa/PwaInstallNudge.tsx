'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { useDictionary } from '@/src/core/i18n'
import {
  INSTALL_NUDGE_DISMISSED_KEY,
  isIosSafari,
  isStandaloneDisplayMode,
  shouldShowInstallNudge,
} from './install-eligibility'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean
}

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(INSTALL_NUDGE_DISMISSED_KEY) === '1'
  } catch {
    return false
  }
}

function persistDismissed(): void {
  try {
    window.localStorage.setItem(INSTALL_NUDGE_DISMISSED_KEY, '1')
  } catch {
    // Ignore storage errors (e.g. private browsing restrictions).
  }
}

const emptySubscribe = () => () => {}

export function PwaInstallNudge({
  hasAttendedShow,
}: {
  hasAttendedShow: boolean
}) {
  const t = useDictionary()
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )
  const [dismissedOverride, setDismissedOverride] = useState(false)
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null)

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault()
      setDeferredPrompt(event as BeforeInstallPromptEvent)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    return () => {
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt
      )
    }
  }, [])

  if (!isClient) {
    return null
  }

  const isDismissed = dismissedOverride || readDismissed()
  const isStandalone = isStandaloneDisplayMode(
    window.matchMedia('(display-mode: standalone)').matches,
    (window.navigator as NavigatorWithStandalone).standalone
  )
  const iosSafari = isIosSafari(window.navigator.userAgent)

  const mode = shouldShowInstallNudge({
    hasAttendedShow,
    isStandalone,
    isDismissed,
    hasBeforeInstallPrompt: deferredPrompt !== null,
    isIosSafari: iosSafari,
  })

  if (!mode) {
    return null
  }

  const handleDismiss = () => {
    persistDismissed()
    setDismissedOverride(true)
    setDeferredPrompt(null)
  }

  const handleInstall = async () => {
    if (!deferredPrompt) return
    await deferredPrompt.prompt()
    await deferredPrompt.userChoice
    persistDismissed()
    setDismissedOverride(true)
    setDeferredPrompt(null)
  }

  return (
    <aside
      aria-label={t.pwa.installNudge.title}
      className="fixed inset-x-4 bottom-20 z-40 mx-auto max-w-md border border-zinc-700 bg-zinc-950/95 p-4 text-zinc-100 shadow-lg backdrop-blur md:bottom-6 md:left-auto md:right-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-zinc-100">
            {t.pwa.installNudge.title}
          </p>
          <p className="text-xs text-zinc-400">
            {mode === 'ios'
              ? t.pwa.installNudge.iosHint
              : t.pwa.installNudge.description}
          </p>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t.pwa.installNudge.dismiss}
          className="shrink-0 p-1 text-zinc-400 transition-colors hover:text-zinc-100"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
      {mode === 'prompt' && (
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={handleInstall}
            className="inline-flex items-center gap-1.5 bg-zinc-100 px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-wider text-zinc-950 transition-colors hover:bg-zinc-200"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
            </svg>
            {t.pwa.installNudge.install}
          </button>
        </div>
      )}
    </aside>
  )
}
