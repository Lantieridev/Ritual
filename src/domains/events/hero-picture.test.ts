import { describe, expect, it } from 'vitest'
import { pickHeroPicture } from './hero-picture'

const external = { image: 'https://cdn-images.dzcdn.net/a.jpg', source: 'deezer' as const, page: 'https://www.deezer.com/artist/1' }
const photos = [
  { url: 'https://x/other.jpg', user_id: 'other' },
  { url: 'https://x/mine.jpg', user_id: 'me' },
]

describe('pickHeroPicture', () => {
  it("puts the viewer's own photo of the show first, with no third-party credit", () => {
    expect(pickHeroPicture(photos, 'me', external)).toEqual({ src: 'https://x/mine.jpg', credit: null })
  })

  it("never uses someone else's photo", () => {
    expect(pickHeroPicture(photos, 'nobody', external).src).toBe(external.image)
    expect(pickHeroPicture(photos, null, external).src).toBe(external.image)
  })

  it('credits the catalogue the picture came from', () => {
    expect(pickHeroPicture([], 'me', external).credit).toEqual({ label: 'Deezer', href: external.page })
  })

  it('leaves the poster when there is no picture', () => {
    expect(pickHeroPicture([], 'me', { image: null, source: null })).toEqual({ src: null, credit: null })
  })
})
