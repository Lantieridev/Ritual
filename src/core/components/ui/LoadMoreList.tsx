'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { interpolate } from '@/src/core/i18n/dictionaries'
import { useDictionary } from '@/src/core/i18n'
import type { Page } from '@/src/core/pagination/cursor'
import { Skeleton } from './Skeleton'

interface LoadMoreListProps<T extends { id: string }> {
  initialItems: T[]
  initialCursor: string | null
  /** Server action returning the page after `cursor`. */
  loadMore: (cursor: string) => Promise<Page<T>>
  /** Renders the accumulated items (the wrapper element is the caller's). */
  children: (items: T[]) => ReactNode
  /** Skeleton shown while the next page loads. */
  skeleton?: ReactNode
}

/**
 * Cursor-paginated list: a "Load more" button for keyboard and screen-reader
 * users, plus automatic loading when the sentinel below the list scrolls near
 * the viewport. Results are announced politely and de-duplicated by id.
 */
export function LoadMoreList<T extends { id: string }>({
  initialItems,
  initialCursor,
  loadMore,
  children,
  skeleton,
}: LoadMoreListProps<T>) {
  const { pagination } = useDictionary()
  const [items, setItems] = useState(initialItems)
  const [cursor, setCursor] = useState(initialCursor)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const busy = useRef(false)
  const sentinel = useRef<HTMLDivElement>(null)

  const next = useCallback(async () => {
    if (!cursor || busy.current) return
    busy.current = true
    setLoading(true)
    setFailed(false)
    try {
      const page = await loadMore(cursor)
      setItems((current) => {
        const known = new Set(current.map((item) => item.id))
        return [...current, ...page.items.filter((item) => !known.has(item.id))]
      })
      setCursor(page.nextCursor)
    } catch {
      setFailed(true)
    } finally {
      busy.current = false
      setLoading(false)
    }
  }, [cursor, loadMore])

  useEffect(() => {
    const node = sentinel.current
    if (!node || !cursor || failed || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void next()
      },
      { rootMargin: '400px 0px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [cursor, failed, next, items.length])

  return (
    <>
      {children(items)}
      <div ref={sentinel} className="mt-6 flex flex-col items-center gap-3">
        {loading && (skeleton ?? <Skeleton className="h-12 w-full max-w-sm motion-reduce:animate-none" />)}
        {failed && (
          <p role="alert" className="font-label text-xs text-ritual-red-hover">
            {pagination.error}
          </p>
        )}
        {cursor && (
          <button
            type="button"
            onClick={() => void next()}
            disabled={loading}
            className="border border-ritual-border px-5 py-3 font-label text-ritual-micro uppercase tracking-[0.14em] text-ritual-gray-text hover:border-ritual-border-2 hover:text-ritual-bone disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-ritual-red"
          >
            {failed ? pagination.retry : loading ? pagination.loading : pagination.loadMore}
          </button>
        )}
        <p aria-live="polite" className="sr-only">
          {loading ? pagination.loading : interpolate(pagination.loaded, { count: items.length })}
          {!cursor && ` ${pagination.allLoaded}`}
        </p>
      </div>
    </>
  )
}
