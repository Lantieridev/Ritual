// @vitest-environment jsdom
import { render, screen, fireEvent, act } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FallbackImage, PhotoBackdrop, isCatalogPhoto } from './FallbackImage'
import { DEMO_PHOTOS, demoFallbackArtwork, isDemoPhotoSrc, photoChain } from './photos'

const primary = DEMO_PHOTOS['demo-artist-1'].sources[0].src
const backup = DEMO_PHOTOS['demo-artist-1'].sources[1].src
const artwork = demoFallbackArtwork('demo-artist-1')

describe('isDemoPhotoSrc', () => {
  it('recognises a sample photo and nothing else', () => {
    expect(isDemoPhotoSrc(primary)).toBe(true)
    expect(isDemoPhotoSrc('https://i.scdn.co/image/abc')).toBe(false)
  })
})

describe('photoChain', () => {
  it('tries every source of a sample photo and ends on local artwork', () => {
    expect(photoChain(primary)).toEqual([primary, backup, artwork])
  })

  it('leaves any other image alone', () => {
    expect(photoChain('https://i.scdn.co/image/abc')).toEqual(['https://i.scdn.co/image/abc'])
  })

  it('gives every sample artist two hosts that fail independently', () => {
    const artists = Object.entries(DEMO_PHOTOS).filter(([key]) => key.startsWith('demo-artist-'))
    expect(artists).toHaveLength(7)
    for (const [, photo] of artists) {
      const hosts = new Set(photo.sources.map((source) => new URL(source.src).hostname.split('.').slice(-2).join('.')))
      expect(hosts.size).toBe(2)
    }
  })

  it('only points at hosts the security policy allows', () => {
    const allowed = ['upload.wikimedia.org', 'thumb.wikimedia.org', 'cdn-images.dzcdn.net', 'live.staticflickr.com']
    for (const photo of Object.values(DEMO_PHOTOS)) {
      for (const source of photo.sources) expect(allowed).toContain(new URL(source.src).hostname)
    }
  })
})

describe('FallbackImage', () => {
  const image = () => screen.getByRole('img', { name: 'Divididos' })

  it('moves to the next source each time one fails, ending on the artwork', () => {
    render(<FallbackImage src={primary} alt="Divididos" fill />)
    fireEvent.error(image())
    expect(image().getAttribute('src')).toBe(backup)
    fireEvent.error(image())
    expect(image().getAttribute('src')).toBe(artwork)
    fireEvent.error(image())
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('treats catalogue hosts as pictures we must not keep resized copies of', () => {
    expect(isCatalogPhoto('https://cdn-images.dzcdn.net/images/artist/abc/1000x1000.jpg')).toBe(true)
    expect(isCatalogPhoto('https://i.scdn.co/image/abc')).toBe(true)
    expect(isCatalogPhoto('https://project.supabase.co/storage/v1/object/public/event-photos/a.jpg')).toBe(false)
    expect(isCatalogPhoto('/demo/demo-artist-1.svg')).toBe(false)
  })

  it('gets out of the way when a real photo fails, so the poster underneath shows', () => {
    render(<FallbackImage src="https://i.scdn.co/image/gone" alt="Divididos" fill />)
    fireEvent.error(image())
    expect(screen.queryByRole('img')).toBeNull()
  })
})

describe('PhotoBackdrop', () => {
  afterEach(() => vi.unstubAllGlobals())

  function stubImage(broken: string[]) {
    vi.stubGlobal(
      'Image',
      class {
        onerror: (() => void) | null = null
        set src(value: string) {
          if (broken.includes(value)) queueMicrotask(() => this.onerror?.())
        }
      },
    )
  }

  const background = (container: HTMLElement) => (container.firstElementChild as HTMLElement).style.backgroundImage

  it('paints the primary source while it loads fine', async () => {
    stubImage([])
    const { container } = render(<PhotoBackdrop image={primary} />)
    await act(async () => {})
    expect(background(container)).toBe(`url("${primary}")`)
  })

  it('walks down the chain when hosts are unreachable', async () => {
    stubImage([primary, backup])
    const { container } = render(<PhotoBackdrop image={primary} />)
    await act(async () => {})
    await act(async () => {})
    expect(background(container)).toBe(`url("${artwork}")`)
  })
})
