// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { FeaturedHeroSlider } from './FeaturedHeroSlider'
import type { EventWithRelations } from '@/src/core/types'

vi.mock('@/src/core/i18n', () => ({
  useDictionary: () => ({
    layout: {
      heroSlider: {
        regionLabel: 'heroSlider.regionLabel',
        previous: 'heroSlider.previous',
        next: 'heroSlider.next',
        pause: 'heroSlider.pause',
        play: 'heroSlider.play',
        slideOf: 'heroSlider.slideOf',
        goToSlide: 'heroSlider.goToSlide',
      },
    },
  }),
  interpolate: (tpl: string) => tpl,
}))

const makeEvent = (id: string, name: string): EventWithRelations =>
  ({
    id,
    name,
    date: '2026-12-20T21:00:00Z',
    end_date: null,
    image_url: null,
    ticket_url: null,
    price: null,
    venues: { id: 'v1', name: 'Niceto', city: 'Buenos Aires', country: 'AR' },
    lineups: [],
  }) as unknown as EventWithRelations

describe('FeaturedHeroSlider', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders single event without carousel controls', () => {
    render(
      <FeaturedHeroSlider
        events={[makeEvent('e1', 'Show Uno')]}
        renderSlide={(ev) => <div>{ev.name}</div>}
      />
    )
    expect(screen.getByText('Show Uno')).toBeInTheDocument()
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
  })

  it('navigates slides via buttons and keyboard', () => {
    const events = [makeEvent('e1', 'Show Uno'), makeEvent('e2', 'Show Dos')]
    render(
      <FeaturedHeroSlider
        events={events}
        renderSlide={(ev) => <div>{ev.name}</div>}
      />
    )

    expect(screen.getByText('Show Uno')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'heroSlider.next' }))
    expect(screen.getByText('Show Dos')).toBeInTheDocument()

    const region = screen.getByRole('region', { name: 'heroSlider.regionLabel' })
    fireEvent.keyDown(region, { key: 'ArrowLeft' })
    expect(screen.getByText('Show Uno')).toBeInTheDocument()
  })

  it('pauses auto-advance on hover and when pause button is clicked', () => {
    const events = [makeEvent('e1', 'Show Uno'), makeEvent('e2', 'Show Dos')]
    render(
      <FeaturedHeroSlider
        events={events}
        autoAdvanceMs={1000}
        renderSlide={(ev) => <div>{ev.name}</div>}
      />
    )

    const region = screen.getByRole('region', { name: 'heroSlider.regionLabel' })
    fireEvent.mouseEnter(region)
    act(() => {
      vi.advanceTimersByTime(2500)
    })
    expect(screen.getByText('Show Uno')).toBeInTheDocument()

    fireEvent.mouseLeave(region)
    act(() => {
      vi.advanceTimersByTime(1100)
    })
    expect(screen.getByText('Show Dos')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'heroSlider.pause' }))
    act(() => {
      vi.advanceTimersByTime(2500)
    })
    expect(screen.getByText('Show Dos')).toBeInTheDocument()
  })

  it('respects prefers-reduced-motion by not auto-advancing', () => {
    const originalMatchMedia = window.matchMedia
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))

    const events = [makeEvent('e1', 'Show Uno'), makeEvent('e2', 'Show Dos')]
    render(
      <FeaturedHeroSlider
        events={events}
        autoAdvanceMs={1000}
        renderSlide={(ev) => <div>{ev.name}</div>}
      />
    )

    act(() => {
      vi.advanceTimersByTime(3000)
    })
    expect(screen.getByText('Show Uno')).toBeInTheDocument()

    window.matchMedia = originalMatchMedia
  })
})
