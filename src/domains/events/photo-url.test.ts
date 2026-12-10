import { describe, expect, it } from 'vitest'
import { resolvePhotoUrl } from '@/src/domains/events/photo-url'

const bucket = (path: string) => `https://project.supabase.co/storage/v1/object/public/event-photos/${path}`

describe('resolvePhotoUrl', () => {
  it('builds the bucket URL for a stored path', () => {
    expect(resolvePhotoUrl('user-1/event-1/a.jpg', bucket)).toBe(bucket('user-1/event-1/a.jpg'))
  })

  it('passes through an allowlisted freely licensed image URL', () => {
    const url = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a7/x.jpg/1920px-x.jpg'
    expect(resolvePhotoUrl(url, bucket)).toBe(url)
  })

  it('never renders an absolute URL from another host', () => {
    expect(resolvePhotoUrl('https://evil.example/x.jpg', bucket)).toBe(bucket('https://evil.example/x.jpg'))
    expect(resolvePhotoUrl('http://upload.wikimedia.org/x.jpg', bucket)).toBe(bucket('http://upload.wikimedia.org/x.jpg'))
  })
})
