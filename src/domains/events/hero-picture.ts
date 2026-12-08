import type { ArtistImageResult } from '@/src/core/lib/artist-image'

export interface HeroPicture {
  src: string | null
  /** Catalogue to credit; null for the viewer's own photo. */
  credit: { label: string; href: string } | null
}

const LABELS = { spotify: 'Spotify', deezer: 'Deezer' } as const

/** The viewer's own photo of the night comes before any catalogue picture. */
export function pickHeroPicture(
  photos: readonly { url: string; user_id?: string }[],
  viewerId: string | null,
  external: ArtistImageResult,
): HeroPicture {
  const own = viewerId ? photos.find((photo) => photo.user_id === viewerId) : undefined
  if (own) return { src: own.url, credit: null }

  const { image, source, page } = external
  return {
    src: image,
    credit: image && source && page ? { label: LABELS[source], href: page } : null,
  }
}
