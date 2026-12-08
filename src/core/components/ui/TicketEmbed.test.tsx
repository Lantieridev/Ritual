// @vitest-environment jsdom
import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TicketEmbed } from './TicketEmbed'

let callback: IntersectionObserverCallback
const observe = vi.fn()

beforeEach(() => {
  observe.mockClear()
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: IntersectionObserverCallback) {
        callback = cb
      }
      observe = observe
      disconnect = vi.fn()
    }
  )
})
afterEach(() => vi.unstubAllGlobals())

const props = { artistLine1: 'BANDA', venue: 'Luna Park', when: 'HOY', date: '2026-12-16' }

describe('TicketEmbed', () => {
  it('does not load the heavy 3D page until the frame is visible', () => {
    const { container } = render(<TicketEmbed {...props} />)
    const frame = container.querySelector('iframe')!
    expect(frame.getAttribute('src')).toBeNull()
    expect(observe).toHaveBeenCalledWith(frame)
  })

  it('loads it once the frame intersects the viewport', () => {
    const { container } = render(<TicketEmbed {...props} />)
    act(() => callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver))
    expect(container.querySelector('iframe')!.getAttribute('src')).toMatch(/^\/tickets\/ticket-hierro\.html\?/)
  })

  it('keeps the screen-reader summary regardless of loading', () => {
    const { getByText } = render(<TicketEmbed {...props} />)
    expect(getByText(/Entrada: BANDA/)).toBeTruthy()
  })

  it('asks the ticket page for a transparent backdrop only when requested', () => {
    const load = (transparent?: boolean) => {
      const { container, unmount } = render(<TicketEmbed {...props} transparent={transparent} />)
      act(() => callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver))
      const src = new URL(container.querySelector('iframe')!.getAttribute('src')!, 'http://localhost')
      unmount()
      return src
    }
    expect(load(true).searchParams.get('bg')).toBe('transparent')
    expect(load().searchParams.has('bg')).toBe(false)
  })
})
