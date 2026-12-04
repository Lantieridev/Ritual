import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it, expect } from 'vitest'

const css = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')

describe('.ritual-photo', () => {
  it('declares its position only inside a layer, so `absolute` can override it', () => {
    expect(css).toMatch(/@layer components \{\s*\.ritual-photo \{\s*position: relative;/)
    expect(css).not.toMatch(/^\.ritual-photo \{\s*position:/m)
  })
})
