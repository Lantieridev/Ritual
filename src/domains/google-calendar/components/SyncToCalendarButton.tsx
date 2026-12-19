'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useDictionary } from '@/src/core/i18n/client'

interface SyncToCalendarButtonProps {
    eventId: string
    isConnected: boolean
}

export function SyncToCalendarButton({ eventId, isConnected }: SyncToCalendarButtonProps) {
    const t = useDictionary()
    const [status, setStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle')
    const [errorMessage, setErrorMessage] = useState<string | null>(null)

    if (!isConnected) {
        return (
            <Link
                href="/profile"
                className="inline-flex items-center rounded-md border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-xs font-medium text-neutral-300 hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
            >
                {t.googleCalendar.connectHint}
            </Link>
        )
    }

    async function handleSync() {
        setStatus('syncing')
        setErrorMessage(null)
        try {
            const res = await fetch('/api/graphql', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    query: 'mutation SyncEvent($eventId: ID!) { syncEventToGoogleCalendar(eventId: $eventId) { ok error } }',
                    variables: { eventId },
                }),
            })
            const json = await res.json()
            const result = json?.data?.syncEventToGoogleCalendar
            if (result?.ok) {
                setStatus('synced')
            } else {
                setStatus('error')
                setErrorMessage(result?.error || t.googleCalendar.syncError)
            }
        } catch {
            setStatus('error')
            setErrorMessage(t.googleCalendar.syncError)
        }
    }

    return (
        <div className="inline-flex flex-col items-start gap-1">
            <button
                type="button"
                onClick={handleSync}
                disabled={status === 'syncing'}
                className="inline-flex items-center rounded-md border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-xs font-medium text-neutral-100 hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 disabled:opacity-50"
            >
                {status === 'syncing'
                    ? t.googleCalendar.syncing
                    : status === 'synced'
                      ? t.googleCalendar.synced
                      : t.googleCalendar.syncButton}
            </button>
            {status === 'error' && errorMessage && (
                <span role="alert" className="text-xs text-red-400">
                    {errorMessage}
                </span>
            )}
        </div>
    )
}
