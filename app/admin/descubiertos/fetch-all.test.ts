import { describe, expect, it, vi } from 'vitest'
import { fetchAllPages, fetchInChunks } from './fetch-all'

describe('fetchAllPages', () => {
  it('keeps asking until a page comes back short', async () => {
    const rows = Array.from({ length: 2400 }, (_, i) => i)
    const page = vi.fn(async (from: number, to: number) => ({ data: rows.slice(from, to + 1), error: null }))
    await expect(fetchAllPages(page)).resolves.toEqual({ data: rows, error: null })
    expect(page).toHaveBeenCalledTimes(3)
  })

  it('returns the first error', async () => {
    const error = { message: 'boom' }
    await expect(fetchAllPages(async () => ({ data: null, error }))).resolves.toEqual({ data: [], error })
  })
})

describe('fetchInChunks', () => {
  it('splits long id lists so the request URL stays small', async () => {
    const ids = Array.from({ length: 250 }, (_, i) => `id-${i}`)
    const query = vi.fn(async (chunk: string[]) => ({ data: chunk, error: null }))
    await expect(fetchInChunks(ids, query)).resolves.toEqual({ data: ids, error: null })
    expect(query).toHaveBeenCalledTimes(3)
  })
})
