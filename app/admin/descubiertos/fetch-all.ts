/** The review queue can hold more rows than one API response returns, and too many ids for one URL. */

type Result<T> = { data: T[] | null; error: { message: string } | null }

const PAGE_SIZE = 1000
const CHUNK_SIZE = 100

export async function fetchAllPages<T>(page: (from: number, to: number) => PromiseLike<Result<T>>) {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1)
    if (error) return { data: rows, error }
    rows.push(...(data ?? []))
    if ((data?.length ?? 0) < PAGE_SIZE) return { data: rows, error: null }
  }
}

export async function fetchInChunks<T>(ids: string[], query: (chunk: string[]) => PromiseLike<Result<T>>) {
  const chunks: string[][] = []
  for (let i = 0; i < ids.length; i += CHUNK_SIZE) chunks.push(ids.slice(i, i + CHUNK_SIZE))
  const results = await Promise.all(chunks.map(query))
  return {
    data: results.flatMap((r) => r.data ?? []),
    error: results.find((r) => r.error)?.error ?? null,
  }
}
