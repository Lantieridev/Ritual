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

/** `next/image` that moves on to the next source when a sample photo fails. */
export function FallbackImage({ src, alt, ...props }: FallbackImageProps) {
  const { current, isSample, next } = usePhotoChain(src)
  const resizable = isSample && current.includes('/1920px-')

  return (
    <Image
      {...props}
      key={current}
      src={current}
      alt={alt}
      loader={resizable ? wikimediaLoader : undefined}
      unoptimized={isSample && !resizable}
      onError={isSample ? next : undefined}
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
