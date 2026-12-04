'use client'

import { useEffect, useState } from 'react'
import Image, { type ImageProps } from 'next/image'
import { photoChain, wikimediaLoader } from './photos'

/** Position in the source chain; it starts over when the image changes. */
function usePhotoChain(src: string) {
  const chain = photoChain(src)
  const [state, setState] = useState({ src, index: 0 })
  const index = state.src === src ? state.index : 0

  return {
    current: chain[index],
    hasNext: index < chain.length - 1,
    isSample: chain.length > 1,
    next: () => setState({ src, index: Math.min(index + 1, chain.length - 1) }),
  }
}

type FallbackImageProps = Omit<ImageProps, 'src' | 'loader' | 'unoptimized' | 'onError'> & { src: string }

const CATALOG_HOSTS = new Set(['i.scdn.co', 'cdn-images.dzcdn.net'])

/** Spotify and Deezer do not allow storing their pictures, resized copies included. */
export function isCatalogPhoto(src: string): boolean {
  return URL.canParse(src) && CATALOG_HOSTS.has(new URL(src).hostname)
}

/**
 * `next/image` that moves on to the next source when a photo fails, and renders
 * nothing once none is left, so the poster underneath shows.
 */
export function FallbackImage({ src, alt, ...props }: FallbackImageProps) {
  const { current, hasNext, isSample, next } = usePhotoChain(src)
  const [failed, setFailed] = useState<string | null>(null)
  const resizable = isSample && current.includes('/1920px-')

  if (failed === current) return null

  return (
    <Image
      {...props}
      key={current}
      src={current}
      alt={alt}
      loader={resizable ? wikimediaLoader : undefined}
      unoptimized={(isSample && !resizable) || isCatalogPhoto(current)}
      onError={() => (hasNext ? next() : setFailed(current))}
    />
  )
}

/**
 * Full-bleed background photo. CSS backgrounds report no errors, so the current
 * source is probed on the side and replaced if it does not load.
 */
export function PhotoBackdrop({ image, position = 'center' }: { image: string; position?: string }) {
  const { current, hasNext, next } = usePhotoChain(image)

  useEffect(() => {
    if (!hasNext) return
    const probe = new window.Image()
    probe.onerror = next
    probe.src = current
    return () => {
      probe.onerror = null
    }
    // `next` is rebuilt on every render; the probe only depends on the URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, hasNext])

  return (
    <div
      className="absolute inset-0 ritual-photo ritual-photo-bg"
      style={{ backgroundImage: `url("${current}")`, backgroundSize: 'cover', backgroundPosition: position }}
    />
  )
}
