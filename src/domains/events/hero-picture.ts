import type { ArtistImageResult } from '@/src/core/lib/artist-image'

export interface HeroPicture {
  src: string | null
  /** Photographer/licence credit when known; null for viewer's own photo or unattributed images. */
  credit: { label: string; href: string } | null
}

/** The viewer's own photo of the night comes before any catalogue picture. */
export function pickHeroPicture(
  photos: readonly { url: string; user_id?: string }[],
  viewerId: string | null,
  external: ArtistImageResult,
): HeroPicture {
  const own = viewerId ? photos.find((photo) => photo.user_id === viewerId) : undefined
  if (own) return { src: own.url, credit: null }

  const { image } = external
  return {
    src: image,
    credit: null,
  }
}
