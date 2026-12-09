'use client'

import { useState, useTransition } from 'react'
import { useMutation, gql } from 'urql'
import { unwrapMutation } from '@/src/graphql/mutation-result'

const SetFestivalArtistSeenMutation = gql`
  mutation SetFestivalArtistSeen($festivalId: ID!, $artistId: ID!, $seen: Boolean!) {
    setFestivalArtistSeen(festivalId: $festivalId, artistId: $artistId, seen: $seen) { success error }
  }
`

interface FestivalArtistSeenToggleProps {
    festivalId: string
    artistId: string
    artistName: string
    initialSeen: boolean
}

export function FestivalArtistSeenToggle({ festivalId, artistId, artistName, initialSeen }: FestivalArtistSeenToggleProps) {
    const [seen, setSeen] = useState(initialSeen)
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    const [, setFestivalArtistSeen] = useMutation(SetFestivalArtistSeenMutation)

    function handleToggle() {
        const previous = seen
        const next = !previous
        setSeen(next)
        setError(null)
        startTransition(async () => {
            const result = unwrapMutation<{ success?: boolean; error?: string }>(
                await setFestivalArtistSeen({ festivalId, artistId, seen: next }),
                'setFestivalArtistSeen',
                'No se pudo guardar.'
            )
            if (result.error || !result.success) {
                setSeen(previous)
                setError(result.error ?? 'No se pudo guardar.')
            }
        })
    }

    return (
        <span className="inline-flex items-center gap-2">
            <button
                type="button"
                onClick={handleToggle}
                disabled={isPending}
                aria-pressed={seen}
                aria-label={`${seen ? 'Desmarcar' : 'Marcar como visto'}: ${artistName}`}
                className={`font-label text-ritual-micro tracking-[0.1em] uppercase border px-2 py-1 transition-colors disabled:opacity-60 ${
                    seen
                        ? 'border-ritual-red text-ritual-bone'
                        : 'border-ritual-border text-ritual-gray-text hover:text-ritual-bone hover:border-ritual-border-2'
                }`}
            >
                {seen ? 'Visto ✓' : 'Lo vi'}
            </button>
            {error && <span role="alert" className="text-ritual-red-hover">{error}</span>}
        </span>
    )
}
