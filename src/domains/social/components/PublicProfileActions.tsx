'use client'

import { useState, useTransition } from 'react'
import { followUserAction, reportUserProfileAction, unfollowUserAction } from '../actions'

interface PublicProfileActionsProps {
  targetUserId: string
  initialFollowing: boolean
}

export function PublicProfileActions({ targetUserId, initialFollowing }: PublicProfileActionsProps) {
  const [following, setFollowing] = useState(initialFollowing)
  const [reported, setReported] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleFollowToggle() {
    setError(null)
    startTransition(async () => {
      const res = following
        ? await unfollowUserAction(targetUserId)
        : await followUserAction(targetUserId)
      if (res.error) {
        setError(res.error)
      } else {
        setFollowing((prev) => !prev)
      }
    })
  }

  function handleReport() {
    setError(null)
    startTransition(async () => {
      const res = await reportUserProfileAction(targetUserId, 'Contenido inapropiado')
      if (res.error) {
        setError(res.error)
      } else {
        setReported(true)
      }
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={isPending}
        onClick={handleFollowToggle}
        className="ritual-cta bg-ritual-red text-ritual-bone px-5 py-2 font-label text-ritual-micro tracking-[0.14em] uppercase disabled:opacity-50"
      >
        {following ? 'Siguiendo' : 'Seguir'}
      </button>

      {reported ? (
        <span className="font-label text-ritual-micro uppercase text-ritual-gray-text">
          Reporte enviado
        </span>
      ) : (
        <button
          type="button"
          disabled={isPending}
          onClick={handleReport}
          className="border border-ritual-border px-4 py-2 font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text hover:text-ritual-bone disabled:opacity-50"
        >
          Reportar
        </button>
      )}

      {error && (
        <p role="alert" className="w-full font-label text-xs text-ritual-red-hover">
          {error}
        </p>
      )}
    </div>
  )
}
