// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const mockAddExternalEvent = vi.fn()
const mockPush = vi.fn()

vi.mock('urql', async () => {
  const actual = await vi.importActual<typeof import('urql')>('urql')
  return { ...actual, useMutation: () => [{ fetching: false }, mockAddExternalEvent] }
})

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}))

import { FutureEventsResults } from '@/src/domains/events/components/FutureEventsResults'
import { TRANSPORT_ERROR_MESSAGE } from '@/src/graphql/mutation-result'
import { transportError } from '@/src/graphql/transport-failure.testing'
import type { FutureEvent } from '@/src/core/types'

const event: FutureEvent = {
  id: 'ev-1',
  title: 'Bandalos Chinos en Niceto',
  datetime: '2099-05-01T20:00:00Z',
  venue: { name: 'Niceto', city: 'CABA', country: 'AR' },
  lineup: ['Bandalos Chinos'],
}

describe('FutureEventsResults', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows a full empty state (non-compact) with the search query when there are no results', () => {
    render(<FutureEventsResults events={[]} searchQuery="Bandalos" />)
    expect(screen.getByText(/No se encontraron shows futuros para "Bandalos"/)).toBeInTheDocument()
  })

  it('shows a compact empty state when compact is true', () => {
    render(<FutureEventsResults events={[]} compact />)
    expect(screen.getByText('No se encontraron shows próximos.')).toBeInTheDocument()
  })

  it('lets an unbroken search query wrap instead of overflowing the page (QA 2026-12-07: a 300-char query with no spaces pushed scrollWidth past the viewport)', () => {
    const unbrokenQuery = 'A'.repeat(300)
    render(<FutureEventsResults events={[]} searchQuery={unbrokenQuery} />)
    const message = screen.getByText(new RegExp(`No se encontraron shows futuros para "${unbrokenQuery}"`))
    expect(message.className).toContain('break-words')
  })

  it('renders the event title and venue', () => {
    render(<FutureEventsResults events={[event]} />)
    expect(screen.getByText('Bandalos Chinos en Niceto')).toBeInTheDocument()
    expect(screen.getByText(/Niceto, CABA/)).toBeInTheDocument()
  })

  // Issue #57: el dato ya viaja desde Ticketmaster y se tiraba antes de
  // llegar a la UI.
  it('shows the price range when Ticketmaster reports one', () => {
    render(<FutureEventsResults events={[{ ...event, priceRange: { min: 15000, max: 45000, currency: 'ARS' } }]} />)
    expect(screen.getByText(/15\.000/)).toBeInTheDocument()
    expect(screen.getByText(/45\.000/)).toBeInTheDocument()
  })

  it('degrades cleanly (no price text, no error) when there is no price range', () => {
    render(<FutureEventsResults events={[event]} />)
    expect(screen.queryByText(/\$/)).not.toBeInTheDocument()
  })

  it('marks every result as a verified Ticketmaster result, distinct from a manually loaded event', () => {
    render(<FutureEventsResults events={[event]} />)
    expect(screen.getByText(/Verificado/)).toBeInTheDocument()
  })

  it('adds the event and navigates to its detail page on success', async () => {
    mockAddExternalEvent.mockResolvedValue({
      data: { addExternalEvent: { eventId: 'new-event-1' } },
    })
    render(<FutureEventsResults events={[event]} />)

    await userEvent.click(screen.getByRole('button'))

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/events/new-event-1')
    })
    // Sin `id` ni `url`: la mutation solo lee lo que necesita para importar.
    expect(mockAddExternalEvent).toHaveBeenCalledWith({
      input: {
        title: event.title,
        datetime: event.datetime,
        venue: { name: 'Niceto', city: 'CABA', country: 'AR' },
        lineup: event.lineup,
      },
      artistNameForLineup: 'Bandalos Chinos',
    })
  })

  it('shows a per-event error and does not navigate when adding fails', async () => {
    mockAddExternalEvent.mockResolvedValue({
      data: { addExternalEvent: { error: 'Ya existe un evento similar.' } },
    })
    render(<FutureEventsResults events={[event]} />)

    await userEvent.click(screen.getByRole('button'))

    await waitFor(() => {
      expect(screen.getByText('Ya existe un evento similar.')).toBeInTheDocument()
    })
    expect(mockPush).not.toHaveBeenCalled()
  })

  it('disables the button once the event has been added', async () => {
    mockAddExternalEvent.mockResolvedValue({
      data: { addExternalEvent: { eventId: 'new-event-1' } },
    })
    render(<FutureEventsResults events={[event]} />)

    await userEvent.click(screen.getByRole('button'))

    await waitFor(() => {
      expect(screen.getByRole('button')).toBeDisabled()
    })
  })

  // Sin unwrapMutation, `data` undefined se leía como éxito: el botón quedaba
  // marcado como agregado por un show que nunca se creó.
  it('reports an error and keeps the event addable when the request never reaches the resolver', async () => {
    mockAddExternalEvent.mockResolvedValue({ data: undefined, error: transportError() })
    render(<FutureEventsResults events={[event]} />)

    await userEvent.click(screen.getByRole('button'))

    await waitFor(() => {
      expect(screen.getByText(TRANSPORT_ERROR_MESSAGE)).toBeInTheDocument()
    })
    expect(mockPush).not.toHaveBeenCalled()
    expect(screen.getByRole('button')).toBeEnabled()
  })
})
