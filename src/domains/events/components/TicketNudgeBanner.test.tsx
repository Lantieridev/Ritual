// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { TicketNudgeBanner } from './TicketNudgeBanner'

vi.mock('@/src/domains/events/attendance-actions', () => ({
  setTicketStatus: vi.fn().mockResolvedValue({}),
}))

describe('TicketNudgeBanner', () => {
  it('renders an https ticket link and suppresses non-http(s) javascript: URLs', () => {
    const { rerender } = render(
      <TicketNudgeBanner
        items={[
          {
            id: 'ev-safe',
            name: 'Safe Show',
            date: '2027-06-10T21:00:00Z',
            ticketUrl: 'https://tickets.example.com/show',
            onSaleAt: null,
            isSaleOpen: true,
          },
        ]}
      />
    )
    const buyLink = screen.getByRole('link', { name: /comprar|buy/i })
    expect(buyLink).toHaveAttribute('href', 'https://tickets.example.com/show')

    rerender(
      <TicketNudgeBanner
        items={[
          {
            id: 'ev-xss',
            name: 'Unsafe Show',
            date: '2027-06-10T21:00:00Z',
            ticketUrl: 'javascript:alert(1)',
            onSaleAt: null,
            isSaleOpen: true,
          },
        ]}
      />
    )
    expect(screen.queryByRole('link', { name: /comprar|buy/i })).toBeNull()
  })
})
