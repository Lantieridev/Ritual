'use client'

import { useState, useTransition } from 'react'
import { useMutation, gql } from 'urql'
import { unwrapMutation } from '@/src/graphql/mutation-result'
import { StarRating } from '@/src/core/components/ui'

const SaveMemoryMutation = gql`
  mutation SaveMemory(
    $eventId: ID!
    $rating: Int
    $review: String
    $notes: String
    $usedEarProtection: Boolean
    $zone: String
  ) {
    saveMemory(
      eventId: $eventId
      rating: $rating
      review: $review
      notes: $notes
      usedEarProtection: $usedEarProtection
      zone: $zone
    ) {
      error
    }
  }
`

interface RatingAndReviewFormProps {
    eventId: string
    initialRating?: number | null
    initialReview?: string | null
    initialNotes?: string | null
    /** null = todavía no contestó — issue #62. */
    initialUsedEarProtection?: boolean | null
    /** Texto libre ("Campo General", "Platea Alta") — issue #28. */
    initialZone?: string | null
}

const MAX_ZONE = 100

const MAX_REVIEW = 2000
const MAX_NOTES = 5000

export function RatingAndReviewForm({
    eventId,
    initialRating,
    initialReview,
    initialNotes,
    initialUsedEarProtection,
    initialZone,
}: RatingAndReviewFormProps) {
    const [rating, setRating] = useState<number>(initialRating ?? 0)
    const [review, setReview] = useState(initialReview ?? '')
    const [notes, setNotes] = useState(initialNotes ?? '')
    const [usedEarProtection, setUsedEarProtection] = useState<boolean | null>(initialUsedEarProtection ?? null)
    const [zone, setZone] = useState(initialZone ?? '')
    const [saved, setSaved] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    const [, saveMemory] = useMutation(SaveMemoryMutation)

    function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        setSaved(false)
        setError(null)
        startTransition(async () => {
            const result = unwrapMutation(
                await saveMemory({
                    eventId,
                    rating: rating > 0 ? rating : undefined,
                    review: review.trim() || undefined,
                    notes: notes.trim() || undefined,
                    usedEarProtection: usedEarProtection ?? undefined,
                    zone: zone.trim() || undefined,
                }),
                'saveMemory',
                'No se pudo guardar la memoria.'
            )
            if (result.error) {
                setError(result.error)
            } else {
                setSaved(true)
            }
        })
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-5">
            {/* Estrellas */}
            <div>
                <p className="font-label text-ritual-micro tracking-[0.1em] uppercase text-ritual-gray-text mb-2">Tu rating</p>
                <div className="flex items-center gap-1">
                    <StarRating value={rating} onChange={setRating} size="2xl" ariaLabel="Rating del show" />
                    {rating > 0 && (
                        <button
                            type="button"
                            onClick={() => setRating(0)}
                            className="ml-2 min-h-6 min-w-6 font-label text-xs text-ritual-gray-text hover:text-ritual-gray-text transition-colors self-center"
                        >
                            Borrar
                        </button>
                    )}
                </div>
            </div>

            {/* Reseña */}
            <div>
                <label htmlFor="review" className="font-label text-ritual-micro tracking-[0.1em] uppercase text-ritual-gray-text block mb-2">
                    Reseña
                </label>
                <textarea
                    id="review"
                    value={review}
                    onChange={(e) => setReview(e.target.value.slice(0, MAX_REVIEW))}
                    placeholder="¿Cómo estuvo el show? ¿Qué momento fue el mejor?..."
                    rows={3}
                    className="w-full border border-ritual-border bg-ritual-surface px-4 py-3 font-body italic text-sm text-ritual-bone placeholder-ritual-gray-mid focus:border-ritual-red focus:outline-none focus:ring-1 focus:ring-ritual-red/40 resize-none"
                />
                <p className="text-right font-label text-ritual-micro text-ritual-gray-text mt-1">{review.length}/{MAX_REVIEW}</p>
            </div>

            {/* Reducción de daños — issue #62. Opcional, no bloquea nada del
                flujo: no contestar deja usedEarProtection en null para siempre. */}
            <div>
                <p className="font-label text-ritual-micro tracking-[0.1em] uppercase text-ritual-gray-text mb-2">
                    ¿Usaste protectores auditivos?
                </p>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setUsedEarProtection(usedEarProtection === true ? null : true)}
                        aria-pressed={usedEarProtection === true}
                        className={`px-4 py-1.5 font-label text-xs uppercase border transition-colors ${
                            usedEarProtection === true
                                ? 'bg-ritual-red border-ritual-red text-ritual-bone'
                                : 'border-ritual-border text-ritual-gray-text hover:text-ritual-bone hover:border-ritual-border-2'
                        }`}
                    >
                        Sí
                    </button>
                    <button
                        type="button"
                        onClick={() => setUsedEarProtection(usedEarProtection === false ? null : false)}
                        aria-pressed={usedEarProtection === false}
                        className={`px-4 py-1.5 font-label text-xs uppercase border transition-colors ${
                            usedEarProtection === false
                                ? 'bg-ritual-surface border-ritual-border-2 text-ritual-bone'
                                : 'border-ritual-border text-ritual-gray-text hover:text-ritual-bone hover:border-ritual-border-2'
                        }`}
                    >
                        No
                    </button>
                </div>
            </div>

            {/* Zona/sector — issue #28. Texto libre a propósito: no hay
                catálogo de zonas por sede, y forzar un enum sin esa
                geometría real por venue sería inventar estructura que no
                aporta nada sobre texto libre hoy. */}
            <div>
                <label htmlFor="zone" className="font-label text-ritual-micro tracking-[0.1em] uppercase text-ritual-gray-text block mb-2">
                    Zona / sector
                </label>
                <input
                    id="zone"
                    type="text"
                    value={zone}
                    onChange={(e) => setZone(e.target.value.slice(0, MAX_ZONE))}
                    placeholder="Campo General, Platea Alta, Palco..."
                    className="w-full border border-ritual-border bg-ritual-surface px-4 py-2.5 font-body text-sm text-ritual-bone placeholder-ritual-gray-mid focus:border-ritual-red focus:outline-none focus:ring-1 focus:ring-ritual-red/40"
                />
            </div>

            {/* Notas / Setlist */}
            <div>
                <label htmlFor="notes" className="font-label text-ritual-micro tracking-[0.1em] uppercase text-ritual-gray-text block mb-2">
                    Notas / Setlist
                </label>
                <textarea
                    id="notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value.slice(0, MAX_NOTES))}
                    placeholder="Canciones que tocaron, con quién fuiste, momentos especiales..."
                    rows={5}
                    className="w-full border border-ritual-border bg-ritual-surface px-4 py-3 font-label text-sm text-ritual-bone placeholder-ritual-gray-mid focus:border-ritual-red focus:outline-none focus:ring-1 focus:ring-ritual-red/40 resize-none"
                />
                <p className="text-right font-label text-ritual-micro text-ritual-gray-text mt-1">{notes.length}/{MAX_NOTES}</p>
            </div>

            <div className="flex items-center gap-3">
                <button
                    type="submit"
                    disabled={isPending}
                    className="inline-flex items-center justify-center bg-ritual-red px-5 py-2.5 font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-bone hover:bg-ritual-red-hover transition-colors disabled:opacity-50"
                >
                    {isPending ? 'Guardando…' : saved ? '✓ Guardado' : 'Guardar memoria'}
                </button>
                {error && <p className="font-label text-sm text-ritual-red-hover">{error}</p>}
            </div>
        </form>
    )
}
