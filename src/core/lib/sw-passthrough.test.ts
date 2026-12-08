import { describe, expect, it } from 'vitest'
import { isCrossOriginImage } from './sw-passthrough'

const ORIGIN = 'https://ritual.example'

describe('isCrossOriginImage', () => {
  it('lets the browser fetch images from other hosts itself', () => {
    expect(isCrossOriginImage({ destination: 'image', url: 'https://i.scdn.co/image/abc' }, ORIGIN)).toBe(true)
  })

  it('keeps our own images under the service worker', () => {
    expect(isCrossOriginImage({ destination: 'image', url: `${ORIGIN}/demo/demo-artist-1.svg` }, ORIGIN)).toBe(false)
  })

  it('does not touch other cross-origin requests', () => {
    expect(isCrossOriginImage({ destination: '', url: 'https://project.supabase.co/rest/v1/events' }, ORIGIN)).toBe(false)
  })
})
