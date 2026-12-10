'use client'

import { useState, useTransition } from 'react'
import { useMutation, gql } from 'urql'
import { unwrapMutation } from '@/src/graphql/mutation-result'

const SetFestivalPassMutation = gql`
  mutation SetFestivalPass($festivalId: ID!, $hasPass: Boolean!) {
    setFestivalPass(festivalId: $festivalId, hasPass: $hasPass) { success error }
  }
`

interface FestivalPassToggleProps {
    festivalId: string
    initialHasPass: boolean
}

export function FestivalPassToggle({ festivalId, initialHasPass }: FestivalPassToggleProps) {
    const [hasPass, setHasPass] = useState(initialHasPass)
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    const [, setFestivalPass] = useMutation(SetFestivalPassMutation)

    function handleToggle() {
        const prev = hasPass
        const next = !prev
        setHasPass(next)
        setError(null)

        startTransition(async () => {
            const result = unwrapMutation<{ success?: boolean; error?: string }>(
                await setFestivalPass({ festivalId, hasPass: next }),
                'setFestivalPass',
                'No se pudo guardar el abono.'
            )
            if (result.error || !result.success) {
                setHasPass(prev)
                setError(result.error ?? 'No se pudo guardar el abono.')
            }
        })
    }

    return (
        <div className="inline-flex items-center gap-2">
            <button
                type="button"
                disabled={isPending}
                onClick={handleToggle}
                aria-pressed={hasPass}
                className={`inline-flex items-center gap-2 border px-4 py-2.5 font-label text-ritual-micro tracking-[0.1em] uppercase transition-all disabled:opacity-50 ${
                    hasPass
                        ? 'border-ritual-red bg-ritual-red text-ritual-bone'
                        : 'border-ritual-border bg-ritual-surface text-ritual-gray-light-3 hover:border-ritual-border-2'
                }`}
            >
                {isPending ? '…' : 'Tengo abono'}
            </button>
            {error && (
                <p role="alert" className="text-xs text-ritual-red">
                    {error}
                </p>
            )}
        </div>
    )
}
