// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LoadMoreList } from './LoadMoreList'

type Item = { id: string; name: string }

let trigger: () => void = () => {}

beforeEach(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: IntersectionObserverCallback) {
        trigger = () => cb([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver)
      }
      observe = vi.fn()
      disconnect = vi.fn()
    },
  )
})
afterEach(() => vi.unstubAllGlobals())

const render3 = (items: Item[]) => (
  <ul>
    {items.map((i) => (
      <li key={i.id}>{i.name}</li>
    ))}
  </ul>
)

describe('LoadMoreList', () => {
  it('shows the first page and no button when there is no cursor', () => {
    const loadMore = vi.fn()
    render(<LoadMoreList initialItems={[{ id: '1', name: 'Uno' }]} initialCursor={null} loadMore={loadMore}>{render3}</LoadMoreList>)
    expect(screen.getByText('Uno')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('loads the next page with the cursor when the button is pressed and drops duplicates', async () => {
    const loadMore = vi.fn(async () => ({ items: [{ id: '1', name: 'Uno' }, { id: '2', name: 'Dos' }], nextCursor: null }))
    render(<LoadMoreList initialItems={[{ id: '1', name: 'Uno' }]} initialCursor="c1" loadMore={loadMore}>{render3}</LoadMoreList>)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Cargar más' }))
    })
    expect(loadMore).toHaveBeenCalledWith('c1')
    expect(screen.getAllByText('Uno')).toHaveLength(1)
    expect(screen.getByText('Dos')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('loads automatically when the sentinel becomes visible, once at a time', async () => {
    let resolve: (value: { items: Item[]; nextCursor: string | null }) => void = () => {}
    const loadMore = vi.fn(() => new Promise<{ items: Item[]; nextCursor: string | null }>((r) => { resolve = r }))
    render(<LoadMoreList initialItems={[{ id: '1', name: 'Uno' }]} initialCursor="c1" loadMore={loadMore}>{render3}</LoadMoreList>)
    await act(async () => {
      trigger()
      trigger()
    })
    expect(loadMore).toHaveBeenCalledTimes(1)
    await act(async () => resolve({ items: [{ id: '3', name: 'Tres' }], nextCursor: null }))
    expect(screen.getByText('Tres')).toBeTruthy()
  })

  it('reports a failure accessibly and offers a retry', async () => {
    const loadMore = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce({ items: [{ id: '2', name: 'Dos' }], nextCursor: null })
    render(<LoadMoreList initialItems={[]} initialCursor="c1" loadMore={loadMore}>{render3}</LoadMoreList>)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Cargar más' }))
    })
    expect(screen.getByRole('alert').textContent).toContain('No pudimos cargar más')
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    })
    expect(screen.getByText('Dos')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
