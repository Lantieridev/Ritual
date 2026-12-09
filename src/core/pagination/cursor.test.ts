import { describe, expect, it } from 'vitest'
import { type Page, PAGE_SIZE, afterCursorFilter, clampLimit, decodeCursor, encodeCursor, pageFromSorted, toPage } from './cursor'

const rows = Array.from({ length: 7 }, (_, i) => ({ id: `id-${i}`, name: `n${i}` }))
const cursorOf = (r: { id: string; name: string }) => ({ k: r.name, id: r.id })

describe('cursor encoding', () => {
  it('round-trips and rejects garbage', () => {
    const raw = encodeCursor({ k: 'Ñandú, "x"', id: 'a' })
    expect(decodeCursor(raw)).toEqual({ k: 'Ñandú, "x"', id: 'a' })
    expect(decodeCursor('not-a-cursor')).toBeNull()
    expect(decodeCursor(Buffer.from('{"k":1}').toString('base64url'))).toBeNull()
    expect(decodeCursor(null)).toBeNull()
    expect(decodeCursor('')).toBeNull()
  })
})

describe('clampLimit', () => {
  it('defaults and bounds the page size', () => {
    expect(clampLimit(undefined)).toBe(PAGE_SIZE)
    expect(clampLimit(Number.NaN)).toBe(PAGE_SIZE)
    expect(clampLimit(0)).toBe(1)
    expect(clampLimit(5000)).toBe(100)
  })
})

describe('toPage', () => {
  it('drops the probe row and exposes a cursor only when more rows exist', () => {
    const more = toPage(rows.slice(0, 4), 3, cursorOf)
    expect(more.items).toHaveLength(3)
    expect(decodeCursor(more.nextCursor)).toEqual({ k: 'n2', id: 'id-2' })
    const last = toPage(rows.slice(0, 3), 3, cursorOf)
    expect(last.items).toHaveLength(3)
    expect(last.nextCursor).toBeNull()
    expect(toPage([], 3, cursorOf)).toEqual({ items: [], nextCursor: null })
  })
})

describe('pageFromSorted', () => {
  it('walks every row exactly once, ascending', () => {
    const seen: string[] = []
    let cursor: string | null = null
    do {
      const page: Page<(typeof rows)[number]> = pageFromSorted([...rows].reverse(), cursorOf, { cursor, limit: 3 })
      seen.push(...page.items.map((r) => r.id))
      cursor = page.nextCursor
    } while (cursor)
    expect(seen).toEqual(rows.map((r) => r.id))
  })

  it('walks descending and breaks ties by id', () => {
    const tied = [
      { id: 'b', name: 'same' },
      { id: 'a', name: 'same' },
      { id: 'c', name: 'later' },
    ]
    const first = pageFromSorted(tied, cursorOf, { limit: 2, direction: 'desc' })
    expect(first.items.map((r) => r.id)).toEqual(['b', 'a'])
    const second = pageFromSorted(tied, cursorOf, { limit: 2, direction: 'desc', cursor: first.nextCursor })
    expect(second.items.map((r) => r.id)).toEqual(['c'])
    expect(second.nextCursor).toBeNull()
  })

  it('treats an invalid cursor as the first page', () => {
    expect(pageFromSorted(rows, cursorOf, { cursor: 'junk', limit: 2 }).items[0].id).toBe('id-0')
  })
})

describe('afterCursorFilter', () => {
  it('quotes values and picks the operator from the direction', () => {
    expect(afterCursorFilter('name', { k: 'A, B', id: 'x' }, 'asc')).toBe(
      'name.gt."A, B",and(name.eq."A, B",id.gt."x")',
    )
    expect(afterCursorFilter('start_date', { k: '2026-01-01', id: 'x' }, 'desc')).toContain('start_date.lt."2026-01-01"')
    expect(afterCursorFilter('name', { k: 'say "hi"', id: 'x' }, 'asc')).toContain('"say \\"hi\\""')
  })
})
