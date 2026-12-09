import { describe, it, expect } from 'vitest'
import { EXTENSION_BY_TYPE, validateImageMagicBytes } from './image-validation'

describe('image-validation', () => {
  it('maps allowed MIME types to safe extensions', () => {
    expect(EXTENSION_BY_TYPE).toEqual({
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/gif': 'gif',
    })
  })

  it('validates PNG magic bytes and rejects spoofed HTML', () => {
    const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])
    const htmlPayload = new TextEncoder().encode('<html><script>alert(1)</script></html>')
    expect(validateImageMagicBytes(validPng, 'image/png')).toBe(true)
    expect(validateImageMagicBytes(htmlPayload, 'image/png')).toBe(false)
  })

  it('validates JPEG magic bytes', () => {
    const validJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00])
    expect(validateImageMagicBytes(validJpeg, 'image/jpeg')).toBe(true)
    expect(validateImageMagicBytes(new Uint8Array([0x00, 0x01, 0x02]), 'image/jpeg')).toBe(false)
  })

  it('validates GIF87a and GIF89a magic bytes', () => {
    const gif87 = new TextEncoder().encode('GIF87a...')
    const gif89 = new TextEncoder().encode('GIF89a...')
    expect(validateImageMagicBytes(gif87, 'image/gif')).toBe(true)
    expect(validateImageMagicBytes(gif89, 'image/gif')).toBe(true)
    expect(validateImageMagicBytes(new TextEncoder().encode('GIF00a'), 'image/gif')).toBe(false)
  })

  it('validates WebP magic bytes', () => {
    const validWebp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, // RIFF
      0x24, 0x00, 0x00, 0x00, // size
      0x57, 0x45, 0x42, 0x50, // WEBP
    ])
    expect(validateImageMagicBytes(validWebp, 'image/webp')).toBe(true)
    expect(validateImageMagicBytes(new Uint8Array([0x52, 0x49, 0x46, 0x46]), 'image/webp')).toBe(false)
  })

  it('rejects unsupported MIME types', () => {
    const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    expect(validateImageMagicBytes(validPng, 'image/svg+xml')).toBe(false)
  })
})
