'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useDictionary } from '@/src/core/i18n/client'
import type { AttendanceCompanion } from '@/src/domains/events/companions'

interface CompanionsSectionProps {
    attendanceId: string
    initialCompanions: AttendanceCompanion[]
    canEdit: boolean
}

const ADD_COMPANION_MUTATION = `
mutation AddAttendanceCompanion($attendanceId: ID!, $name: String!) {
    addAttendanceCompanion(attendanceId: $attendanceId, name: $name) {
        id
        attendanceId
        companionUserId
        displayName
        username
    }
}
`

const REMOVE_COMPANION_MUTATION = `
mutation RemoveAttendanceCompanion($companionId: ID!) {
    removeAttendanceCompanion(companionId: $companionId)
}
`

export function CompanionsSection({
    attendanceId,
    initialCompanions,
    canEdit,
}: CompanionsSectionProps) {
    const dict = useDictionary()
    const [companions, setCompanions] = useState<AttendanceCompanion[]>(initialCompanions)
    const [input, setInput] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()

    function handleAdd(e: React.FormEvent) {
        e.preventDefault()
        const trimmed = input.trim()
        if (!trimmed) return
        setError(null)

        startTransition(async () => {
            try {
                const res = await fetch('/api/graphql', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        query: ADD_COMPANION_MUTATION,
                        variables: { attendanceId, name: trimmed },
                    }),
                })
                const json = await res.json()
                if (json.errors?.length || !json.data?.addAttendanceCompanion) {
                    setError(json.errors?.[0]?.message ?? dict.companions.errorGeneric)
                    return
                }
                const added = json.data.addAttendanceCompanion
                setCompanions((prev) => [
                    ...prev,
                    {
                        id: added.id,
                        attendance_id: added.attendanceId,
                        companion_user_id: added.companionUserId ?? null,
                        display_name: added.displayName,
                        username: added.username ?? null,
                        is_public_profile: Boolean(added.username),
                    },
                ])
                setInput('')
            } catch {
                setError(dict.companions.errorGeneric)
            }
        })
    }

    function handleRemove(companionId: string) {
        setError(null)
        startTransition(async () => {
            try {
                const res = await fetch('/api/graphql', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        query: REMOVE_COMPANION_MUTATION,
                        variables: { companionId },
                    }),
                })
                const json = await res.json()
                if (json.errors?.length || !json.data?.removeAttendanceCompanion) {
                    setError(json.errors?.[0]?.message ?? dict.companions.errorGeneric)
                    return
                }
                setCompanions((prev) => prev.filter((c) => c.id !== companionId))
            } catch {
                setError(dict.companions.errorGeneric)
            }
        })
    }

    return (
        <div className="space-y-3">
            <p className="font-label text-ritual-micro tracking-[0.1em] uppercase text-ritual-gray-text">
                {dict.companions.label}
            </p>

            {companions.length === 0 ? (
                <p className="text-xs text-ritual-gray-text">{dict.companions.empty}</p>
            ) : (
                <ul className="flex flex-wrap gap-2" aria-label={dict.companions.label}>
                    {companions.map((c) => (
                        <li
                            key={c.id}
                            className="inline-flex items-center gap-1.5 rounded-full border border-ritual-border bg-ritual-surface px-3 py-1 text-xs text-ritual-text"
                        >
                            {c.username ? (
                                <Link
                                    href={`/u/${c.username}`}
                                    className="hover:underline focus:outline-none focus:ring-2 focus:ring-ritual-accent rounded"
                                >
                                    {c.display_name}
                                </Link>
                            ) : (
                                <span>{c.display_name}</span>
                            )}
                            {canEdit && (
                                <button
                                    type="button"
                                    disabled={isPending}
                                    onClick={() => handleRemove(c.id)}
                                    aria-label={dict.companions.removeAria.replace('{name}', c.display_name)}
                                    className="ml-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full text-ritual-gray-text hover:text-ritual-text focus:outline-none focus:ring-2 focus:ring-ritual-accent"
                                >
                                    ×
                                </button>
                            )}
                        </li>
                    ))}
                </ul>
            )}

            {canEdit && (
                <form onSubmit={handleAdd} className="flex items-center gap-2">
                    <label htmlFor={`companion-input-${attendanceId}`} className="sr-only">
                        {dict.companions.label}
                    </label>
                    <input
                        id={`companion-input-${attendanceId}`}
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder={dict.companions.placeholder}
                        maxLength={80}
                        disabled={isPending}
                        className="flex-1 min-h-[40px] rounded-md border border-ritual-border bg-ritual-bg px-3 py-1.5 text-sm text-ritual-text placeholder:text-ritual-gray-text focus:outline-none focus:ring-2 focus:ring-ritual-accent"
                    />
                    <button
                        type="submit"
                        disabled={isPending || !input.trim()}
                        className="min-h-[40px] rounded-md bg-ritual-accent px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-ritual-accent"
                    >
                        {dict.companions.add}
                    </button>
                </form>
            )}

            {error && (
                <p role="alert" className="text-xs text-red-500">
                    {error}
                </p>
            )}
        </div>
    )
}
