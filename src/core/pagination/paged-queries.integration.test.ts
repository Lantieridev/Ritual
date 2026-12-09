/**
 * Runs the real paged data functions against a live PostgREST + Postgres, so the
 * filter strings supabase-js sends (quoting, `or`, `not in`, embedded filters) are
 * exercised for real, not only the SQL they should translate to
 * (that part is covered by supabase/tests/paged_catalog_queries.test.sql in CI).
 *
 * Uses @supabase/postgrest-js directly, the builder behind supabase-js `.from()`.
 * Skipped unless PAGED_QUERIES_REST_URL and PAGED_QUERIES_JWT_SECRET are set, e.g.
 *   PostgREST on :54998 over a database with every migration applied
 *   PAGED_QUERIES_REST_URL=http://localhost:54998 PAGED_QUERIES_JWT_SECRET=... npx vitest run paged-queries
 */
import { createHmac } from 'node:crypto'
import { PostgrestClient } from '@supabase/postgrest-js'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { decodeCursor } from './cursor'

const REST_URL = process.env.PAGED_QUERIES_REST_URL
const SECRET = process.env.PAGED_QUERIES_JWT_SECRET
const enabled = Boolean(REST_URL && SECRET)

const USER_ID = '11111111-1111-1111-1111-111111111111'

function sign(payload: Record<string, unknown>): string {
  const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const head = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(payload)}`
  return `${head}.${createHmac('sha256', SECRET ?? '').update(head).digest('base64url')}`
}

/** Same query builder supabase-js uses for `.from()`, pointed at a bare PostgREST (no /rest/v1 prefix). */
const rest = (role: string) => {
  const jwt = sign({ role })
  return new PostgrestClient(REST_URL ?? 'http://localhost', { headers: { apikey: jwt, Authorization: `Bearer ${jwt}` } })
}
const anon = enabled ? rest('anon') : null
const admin = enabled ? rest('service_role') : null

vi.mock('@/src/core/lib/supabase/server', () => ({ createClient: async () => anon }))
vi.mock('@/src/core/auth/session', () => ({ getCurrentUserId: async () => USER_ID }))

const awkward = (i: number, label: string) =>
  i % 10 === 0 ? `PGT ${label}, "${i}" (sala).` : i % 10 === 1 ? `PGT Ñandú ${label} ${i}` : i % 10 === 2 ? `pgt ${label} ${i}` : `PGT ${label} ${i}`

describe.skipIf(!enabled)('paged queries against a real database', () => {
  async function cleanup() {
    await admin!.from('venues').delete().ilike('name', 'PGT%')
    await admin!.from('artists').delete().ilike('name', 'PGT%')
    await admin!.from('festivals').delete().ilike('name', 'PGT%')
  }

  beforeAll(async () => {
    await cleanup() // leftovers from an interrupted run
    const n = Array.from({ length: 75 }, (_, i) => i + 1)
    const ok = (res: { error: { message: string } | null }) => expect(res.error?.message).toBeUndefined()
    ok(await admin!.from('venues').insert(n.map((i) => ({ name: awkward(i, 'Venue') }))))
    ok(await admin!.from('artists').insert(n.map((i) => ({ name: awkward(i, 'Artist') }))))
    ok(await admin!.from('festivals').insert(n.map((i) => ({ name: `PGT Festival ${i}`, start_date: `2026-01-${String((i % 12) + 1).padStart(2, '0')}` }))))
    ok(await admin!.from('venues').insert([{ name: 'PGT Demo Venue', is_demo: true }]))
  })

  afterAll(cleanup)

  async function walk<T extends { id: string }>(
    page: (cursor: string | null) => Promise<{ items: T[]; nextCursor: string | null }>,
  ): Promise<{ ids: string[]; pages: number }> {
    const ids: string[] = []
    let cursor: string | null = null
    let pages = 0
    do {
      const result = await page(cursor)
      ids.push(...result.items.map((i) => i.id))
      cursor = result.nextCursor
      pages += 1
      expect(pages).toBeLessThan(50)
    } while (cursor)
    return { ids, pages }
  }

  it('venues: every page of 7 and of 30 yields each row once, in database order', async () => {
    const { getVenuesPage } = await import('@/src/domains/venues/data')
    const { data } = await anon!.from('venues').select('id').order('name', { ascending: true }).order('id', { ascending: true })
    const expected = (data ?? []).map((r) => r.id)
    const small = await walk((cursor) => getVenuesPage({ cursor, limit: 7 }))
    const normal = await walk((cursor) => getVenuesPage({ cursor }))
    expect(small.ids).toEqual(expected)
    expect(normal.ids).toEqual(expected)
    expect(small.pages).toBeGreaterThan(normal.pages)
    expect(new Set(small.ids).size).toBe(small.ids.length)
  })

  it('venues: demo rows stay hidden from paging', async () => {
    const { getVenuesPage } = await import('@/src/domains/venues/data')
    const { ids } = await walk((cursor) => getVenuesPage({ cursor, limit: 7 }))
    const { data } = await admin!.from('venues').select('id').eq('is_demo', true)
    for (const row of data ?? []) expect(ids).not.toContain(row.id)
  })

  it('artists: the catalog page honors the cursor, the exclusion list and awkward names', async () => {
    const { getCatalogArtistsPage } = await import('@/src/domains/artists/data')
    const { data } = await anon!.from('artists').select('id, name').order('name', { ascending: true }).order('id', { ascending: true })
    const all = data ?? []
    const excluded = all.filter((_, i) => i % 9 === 0).map((a) => a.id)
    const expected = all.filter((a) => !excluded.includes(a.id)).map((a) => a.id)
    const { ids } = await walk((cursor) => getCatalogArtistsPage({ cursor, limit: 7, excludeIds: excluded }))
    expect(ids).toEqual(expected)
  })

  it('artists: the collection lookup matches by name and by wishlist id, quoting awkward names', async () => {
    const { getCollectionArtists } = await import('@/src/domains/artists/data')
    const { data } = await anon!.from('artists').select('id, name').ilike('name', 'PGT%').order('name').limit(20)
    const rows = data ?? []
    const names = rows.slice(0, 10).map((r) => r.name)
    const wishlist = rows.slice(10, 12).map((r) => r.id)
    const found = await getCollectionArtists(names, wishlist)
    expect(found.map((a) => a.id).sort()).toEqual([...rows.slice(0, 10), ...rows.slice(10, 12)].map((r) => r.id).sort())
  })

  it('festivals: newest first, ties broken by id, no gaps or repeats', async () => {
    const { getFestivalsPage } = await import('@/src/domains/festivals/data')
    const { data } = await anon!.from('festivals').select('id').order('start_date', { ascending: false }).order('id', { ascending: false })
    const expected = (data ?? []).map((r) => r.id)
    const { ids } = await walk((cursor) => getFestivalsPage({ cursor, limit: 7 }))
    expect(ids).toEqual(expected)
  })

  it('emits a cursor only when another page exists', async () => {
    const { getVenuesPage } = await import('@/src/domains/venues/data')
    const first = await getVenuesPage({ limit: 5 })
    expect(first.items).toHaveLength(5)
    expect(decodeCursor(first.nextCursor)).not.toBeNull()
    const everything = await getVenuesPage({ limit: 100 })
    expect(everything.nextCursor).toBeNull()
  })
})
