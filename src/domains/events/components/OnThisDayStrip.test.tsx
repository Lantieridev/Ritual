// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { OnThisDayStrip } from './OnThisDayStrip'
import type { EventWithAttendance } from '@/src/domains/events/service'

const mk = (id: string, name: string, date: string) =>
  ({ id, name, date, venue_id: null, venues: null, lineups: [], attendance: [{ status: 'went' }] }) as unknown as EventWithAttendance

describe('OnThisDayStrip', () => {
  it('renders nothing without items', () => {
    const { container } = render(<OnThisDayStrip items={[]} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('renders each throwback with years-ago copy and a link to the event', () => {
    render(
      <OnThisDayStrip
        items={[
          { event: mk('e1', 'Show Uno', '2026-03-12'), yearsAgo: 1 },
          { event: mk('e2', 'Show Dos', '2024-03-12'), yearsAgo: 3 },
        ]}
      />
    )
    expect(screen.getByText(/hace 1 año/i)).toBeInTheDocument()
    expect(screen.getByText(/hace 3 años/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Show Uno/ })).toHaveAttribute('href', '/events/e1')
  })
})
