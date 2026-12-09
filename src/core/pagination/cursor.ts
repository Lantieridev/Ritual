/**
 * Keyset (cursor) pagination helpers. A cursor is the sort key and id of the
 * last row a page returned; the next page asks for rows strictly after it, so
 * pages stay stable when rows are added or removed (unlike offsets).
 */
export const PAGE_SIZE = 30

export type SortDirection = 'asc' | 'desc'

export interface Cursor {
  /** Value of the sort column on the last returned row. */
  k: string
  /** Id of that row; breaks ties between equal sort values. */
  id: string
}

export interface Page<T> {
  items: T[]
  /** Opaque cursor for the next page, or null when this was the last one. */
  nextCursor: string | null
}

export function encodeCursor(cursor: Cursor): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url')
}

/** Returns null for anything that is not a well-formed cursor (never throws). */
export function decodeCursor(raw: string | null | undefined): Cursor | null {
  if (!raw) return null
  try {
    const parsed: unknown = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'))
    if (typeof parsed !== 'object' || parsed === null) return null
    const { k, id } = parsed as Record<string, unknown>
    return typeof k === 'string' && typeof id === 'string' ? { k, id } : null
  } catch {
    return null
  }
}

/** Clamps a requested page size to something safe. */
export function clampLimit(limit: number | undefined): number {
  if (limit === undefined || !Number.isFinite(limit)) return PAGE_SIZE
  return Math.min(Math.max(Math.trunc(limit), 1), 100)
}

/**
 * Turns `limit + 1` fetched rows into a page: the extra row only signals that
 * another page exists and is dropped.
 */
export function toPage<T>(rows: readonly T[], limit: number, cursorOf: (row: T) => Cursor): Page<T> {
  const hasMore = rows.length > limit
  const items = hasMore ? rows.slice(0, limit) : [...rows]
  const last = items[items.length - 1]
  return { items, nextCursor: hasMore && last ? encodeCursor(cursorOf(last)) : null }
}

/** Compares (key, id) pairs by code unit, the same order `pageFromSorted` uses. */
function compare(a: Cursor, b: Cursor): number {
  if (a.k !== b.k) return a.k < b.k ? -1 : 1
  if (a.id !== b.id) return a.id < b.id ? -1 : 1
  return 0
}

/** Pages an in-memory list (demo data) with the same cursor semantics as the database queries. */
export function pageFromSorted<T>(
  rows: readonly T[],
  cursorOf: (row: T) => Cursor,
  options: { cursor?: string | null; limit?: number; direction?: SortDirection } = {},
): Page<T> {
  const limit = clampLimit(options.limit)
  const sign = options.direction === 'desc' ? -1 : 1
  const sorted = [...rows].sort((a, b) => sign * compare(cursorOf(a), cursorOf(b)))
  const after = decodeCursor(options.cursor)
  const remaining = after ? sorted.filter((row) => sign * compare(cursorOf(row), after) > 0) : sorted
  return toPage(remaining.slice(0, limit + 1), limit, cursorOf)
}

/**
 * PostgREST `or` filter for "strictly after the cursor" on (column, id).
 * Values are double-quoted so commas, parentheses and dots in names stay literal.
 */
export function afterCursorFilter(column: string, cursor: Cursor, direction: SortDirection): string {
  const op = direction === 'desc' ? 'lt' : 'gt'
  const quote = (value: string) => `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
  return `${column}.${op}.${quote(cursor.k)},and(${column}.eq.${quote(cursor.k)},id.${op}.${quote(cursor.id)})`
}
