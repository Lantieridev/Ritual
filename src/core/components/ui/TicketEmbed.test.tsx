// @vitest-environment jsdom
import { act, fireEvent, render } from '@testing-library/react'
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

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 5)) })

const props = { artistLine1: 'BANDA', venue: 'Luna Park', when: 'HOY', date: '2026-12-16' }

describe('TicketEmbed', () => {
  it('does not load the heavy 3D page until the frame is visible', () => {
    const { container } = render(<TicketEmbed {...props} />)
    const frame = container.querySelector('iframe')!
    expect(frame.getAttribute('src')).toBeNull()
    expect(observe).toHaveBeenCalledWith(frame)
  })

  it('shows a light poster and keeps the frame empty when visible but not requested', () => {
    const { container, getByTestId } = render(<TicketEmbed {...props} />)
    act(() => callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver))
    expect(getByTestId('ticket-poster')).toBeTruthy()
    expect(container.querySelector('iframe')!.getAttribute('src')).toBeNull()
  })

  it('loads the 3D page once visible, loaded and the person engages with it', async () => {
    const { container } = render(<TicketEmbed {...props} />)
    await settle()
    act(() => callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver))
    fireEvent.pointerEnter(container.querySelector('iframe')!.parentElement!)
    expect(container.querySelector('iframe')!.getAttribute('src')).toMatch(/^\/tickets\/ticket-hierro\.html\?/)
  })

  it('keeps the screen-reader summary regardless of loading', () => {
    const { getByText } = render(<TicketEmbed {...props} />)
    expect(getByText(/Entrada: BANDA/)).toBeTruthy()
  })

  it('asks the ticket page for a transparent backdrop only when requested', async () => {
    const load = async (transparent?: boolean) => {
      const { container, unmount } = render(<TicketEmbed {...props} transparent={transparent} />)
      await settle()
      act(() => callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver))
      fireEvent.pointerEnter(container.querySelector('iframe')!.parentElement!)
      const src = new URL(container.querySelector('iframe')!.getAttribute('src')!, 'http://localhost')
      unmount()
      return src
    }
    expect((await load(true)).searchParams.get('bg')).toBe('transparent')
    expect((await load()).searchParams.has('bg')).toBe(false)
  })

  it('el talón liviano muestra sector, fecha y línea de corte en el área central', () => {
    const { getByTestId } = render(
      <TicketEmbed
        artistLine1="DIVIDIDOS"
        venue="Obras"
        when="SÁBADO 14 DICIEMBRE"
        date="2026-12-14"
        seat="Campo general"
      />,
    )
    const poster = getByTestId('ticket-poster')
    expect(poster.textContent).toContain('Campo general')
    expect(poster.textContent).toContain('2026-12-14')
    expect(poster.querySelector('[data-ticket-perforation]')).toBeTruthy()
  })
})
