'use client'

import { useState } from 'react'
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

const OPTIMIZABLE_WIKIMEDIA_HOSTS = new Set(['upload.wikimedia.org', 'thumb.wikimedia.org'])

/** Wikimedia images are large; Next's optimizer resizes them once and the CDN caches the result. */
function isOptimizableOriginal(src: string): boolean {
  return URL.canParse(src) && OPTIMIZABLE_WIKIMEDIA_HOSTS.has(new URL(src).hostname)
}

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
      unoptimized={(isSample && !resizable && !isOptimizableOriginal(current)) || isCatalogPhoto(current)}
      onError={() => (hasNext ? next() : setFailed(current))}
    />
  )
}

/**
 * Full-bleed background photo. It is an optimized `next/image` (right size per
 * viewport, modern format, CDN cached) instead of a CSS background that
 * downloaded the original file; `onError` moves on to the next source.
 */
export function PhotoBackdrop({
  image,
  position = 'center',
  priority = false,
}: {
  image: string
  position?: string
  priority?: boolean
}) {
  const { current, hasNext, isSample, next } = usePhotoChain(image)
  const resizable = current.includes('/1920px-')
  return (
    <div className="absolute inset-0 ritual-photo ritual-photo-bg">
      <Image
        key={current}
        src={current}
        alt=""
        fill
        sizes="100vw"
        priority={priority}
        fetchPriority={priority ? 'high' : undefined}
        loader={resizable ? wikimediaLoader : undefined}
        unoptimized={(isSample && !resizable && !isOptimizableOriginal(current)) || isCatalogPhoto(current)}
        className="object-cover !filter-none"
        style={{ objectPosition: position }}
        onError={() => hasNext && next()}
      />
    </div>
  )
}
