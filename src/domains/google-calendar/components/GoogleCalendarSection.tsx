'use client'

import { useState } from 'react'
import { useDictionary } from '@/src/core/i18n/client'

interface GoogleCalendarSectionProps {
    initialConnected: boolean
    oauthStatus?: string
}

export function GoogleCalendarSection({ initialConnected, oauthStatus }: GoogleCalendarSectionProps) {
    const t = useDictionary()
    const [connected, setConnected] = useState(initialConnected)
    const [disconnecting, setDisconnecting] = useState(false)
    const [error, setError] = useState<string | null>(null)

    async function handleDisconnect() {
        setDisconnecting(true)
        setError(null)
        try {
            const res = await fetch('/api/graphql', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    query: 'mutation { disconnectGoogleCalendar { ok error } }',
                }),
            })
            const json = await res.json()
            const result = json?.data?.disconnectGoogleCalendar
            if (result?.ok) {
                setConnected(false)
            } else {
                setError(result?.error || t.googleCalendar.oauthError)
            }
        } catch {
            setError(t.googleCalendar.oauthError)
        } finally {
            setDisconnecting(false)
        }
    }

    return (
        <section
            aria-labelledby="google-calendar-heading"
            className="rounded-lg border border-neutral-800 bg-neutral-950/60 p-4 space-y-3"
        >
            <div className="flex items-center justify-between gap-3">
                <div>
                    <h2 id="google-calendar-heading" className="text-base font-semibold text-neutral-100">
                        {t.googleCalendar.title}
                    </h2>
                    <p className="text-sm text-neutral-400">
                        {t.googleCalendar.description}
                    </p>
                </div>
                <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        connected
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                            : 'bg-neutral-900 text-neutral-400 border border-neutral-700'
                    }`}
                >
                    {connected ? t.googleCalendar.connected : t.googleCalendar.notConnected}
                </span>
            </div>

            {oauthStatus === 'connected' && (
                <p role="status" className="text-sm text-emerald-400">
                    {t.googleCalendar.oauthConnected}
                </p>
            )}
            {oauthStatus === 'error' && (
                <p role="alert" className="text-sm text-red-400">
                    {t.googleCalendar.oauthError}
                </p>
            )}
            {error && (
                <p role="alert" className="text-sm text-red-400">
                    {error}
                </p>
            )}

            <div>
                {connected ? (
                    <button
                        type="button"
                        onClick={handleDisconnect}
                        disabled={disconnecting}
                        className="rounded-md border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-sm font-medium text-neutral-200 hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 disabled:opacity-50"
                    >
                        {disconnecting ? t.googleCalendar.disconnecting : t.googleCalendar.disconnect}
                    </button>
                ) : (
                    <a
                        href="/api/google-calendar/authorize"
                        className="inline-block rounded-md bg-amber-500 px-3 py-1.5 text-sm font-medium text-neutral-950 hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                    >
                        {t.googleCalendar.connect}
                    </a>
                )}
            </div>
        </section>
    )
}
