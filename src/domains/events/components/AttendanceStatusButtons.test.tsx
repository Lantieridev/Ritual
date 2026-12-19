// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { todayDateOnly } from '@/src/core/lib/dates'

const mockSetAttendanceStatus = vi.fn()
const mockRemoveAttendance = vi.fn()
const mockSetTicket = vi.fn()
const mockSetTicketStatus = vi.fn()

vi.mock('urql', async (importOriginal) => {
  const actual = await importOriginal<typeof import('urql')>()
  return {
    ...actual,
    useMutation: (query: { definitions?: Array<{ name?: { value?: string } }> }) => {
      const opName = query?.definitions?.[0]?.name?.value
      if (opName === 'RemoveAttendance') return [{ fetching: false }, mockRemoveAttendance]
      if (opName === 'SetTicket') return [{ fetching: false }, mockSetTicket]
      return [{ fetching: false }, mockSetAttendanceStatus]
    },
  }
})

vi.mock('@/src/domains/events/attendance-actions', () => ({
  setTicketStatus: (...args: unknown[]) => mockSetTicketStatus(...args),
}))

import { AttendanceStatusButtons } from '@/src/domains/events/components/AttendanceStatusButtons'

const FUTURE_DATE = '2099-05-01'
const PAST_DATE = '2020-05-01'

describe('AttendanceStatusButtons', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows "Fui" and "No fui" for past events', () => {
    render(<AttendanceStatusButtons eventId="e1" currentStatus={null} eventDate={PAST_DATE} />)

    expect(screen.getByRole('button', { name: 'Fui' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'No fui' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Me interesa' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Voy' })).not.toBeInTheDocument()
  })

  it('offers "No voy" on future shows and stores it as missed', async () => {
    mockSetAttendanceStatus.mockResolvedValue({ data: { setAttendanceStatus: { error: null } } })
    render(<AttendanceStatusButtons eventId="e1" currentStatus={null} eventDate={FUTURE_DATE} />)

    await userEvent.click(screen.getByRole('button', { name: 'No voy' }))

    await waitFor(() => {
      expect(mockSetAttendanceStatus).toHaveBeenCalledWith({ eventId: 'e1', status: 'missed' })
    })
    expect(mockRemoveAttendance).not.toHaveBeenCalled()
  })

  it('shows "Me interesa" and "Voy" for future events, not "Fui" or "No fui"', () => {
    render(<AttendanceStatusButtons eventId="e1" currentStatus={null} eventDate={FUTURE_DATE} />)

    expect(screen.getByRole('button', { name: 'Me interesa' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Voy' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Fui' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'No fui' })).not.toBeInTheDocument()
  })

  it('offers "Voy" and "Fui" on the show day', () => {
    render(<AttendanceStatusButtons eventId="e1" currentStatus={null} eventDate={todayDateOnly()} />)

    expect(screen.getByRole('button', { name: 'Voy' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fui' })).toBeInTheDocument()
  })

  it('warns when the saved status does not match the options available for this event\'s timing', () => {
    render(<AttendanceStatusButtons eventId="e1" currentStatus="going" eventDate={PAST_DATE} />)

    expect(screen.getByText(/Tenías marcado "Voy"/)).toBeInTheDocument()
  })

  it('calls setAttendanceStatus and marks the option active on success', async () => {
    mockSetAttendanceStatus.mockResolvedValue({ data: { setAttendanceStatus: { error: null } } })
    render(<AttendanceStatusButtons eventId="e1" currentStatus={null} eventDate={FUTURE_DATE} />)

    await userEvent.click(screen.getByRole('button', { name: 'Voy' }))

    expect(mockSetAttendanceStatus).toHaveBeenCalledWith({ eventId: 'e1', status: 'going' })
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Voy' })).toHaveClass('bg-ritual-red')
    })
  })

  it('does not mark the option active when the action returns an error', async () => {
    mockSetAttendanceStatus.mockResolvedValue({ data: { setAttendanceStatus: { error: 'boom' } } })
    render(<AttendanceStatusButtons eventId="e1" currentStatus={null} eventDate={FUTURE_DATE} />)

    await userEvent.click(screen.getByRole('button', { name: 'Voy' }))

    await waitFor(() => {
      expect(mockSetAttendanceStatus).toHaveBeenCalled()
    })
    expect(screen.getByRole('button', { name: 'Voy' })).not.toHaveClass('bg-ritual-red')
  })

  it('calls removeAttendance and clears the active state when clicking the already active button', async () => {
    mockRemoveAttendance.mockResolvedValue({ data: { removeAttendance: { error: null } } })
    render(<AttendanceStatusButtons eventId="e1" currentStatus="going" eventDate={FUTURE_DATE} />)

    const goingBtn = screen.getByRole('button', { name: 'Voy' })
    expect(goingBtn).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(goingBtn)

    expect(mockRemoveAttendance).toHaveBeenCalledWith({ eventId: 'e1' })
    expect(mockSetAttendanceStatus).not.toHaveBeenCalled()
    await waitFor(() => {
      expect(goingBtn).toHaveAttribute('aria-pressed', 'false')
    })
    expect(goingBtn).not.toHaveClass('bg-ritual-red')
  })

  it('restores the active state when removeAttendance returns an error', async () => {
    mockRemoveAttendance.mockResolvedValue({ data: { removeAttendance: { error: 'boom' } } })
    render(<AttendanceStatusButtons eventId="e1" currentStatus="going" eventDate={FUTURE_DATE} />)

    const goingBtn = screen.getByRole('button', { name: 'Voy' })
    await userEvent.click(goingBtn)

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('boom')
    })
    expect(goingBtn).toHaveAttribute('aria-pressed', 'true')
    expect(goingBtn).toHaveClass('bg-ritual-red')
  })

  it('shows "Tengo entrada" toggle only for going/went on non-past shows and calls setTicket', async () => {
    mockSetTicketStatus.mockResolvedValue({})
    const { unmount } = render(
      <AttendanceStatusButtons eventId="e1" currentStatus="interested" eventDate={FUTURE_DATE} />,
    )
    expect(screen.queryByRole('button', { name: /Tengo entrada/i })).not.toBeInTheDocument()
    unmount()

    render(<AttendanceStatusButtons eventId="e1" currentStatus="going" eventDate={FUTURE_DATE} hasTicket={false} />)
    const ticketBtn = screen.getByRole('button', { name: /Tengo entrada/i })
    expect(ticketBtn).toHaveAttribute('aria-pressed', 'false')

    await userEvent.click(ticketBtn)
    expect(mockSetTicketStatus).toHaveBeenCalledWith('e1', 'bought', null, null)
    await waitFor(() => {
      expect(ticketBtn).toHaveAttribute('aria-pressed', 'true')
    })
  })

  it('hides "Tengo entrada" toggle on past shows', () => {
    render(<AttendanceStatusButtons eventId="e1" currentStatus="went" eventDate={PAST_DATE} hasTicket={true} />)
    expect(screen.queryByRole('button', { name: /Tengo entrada/i })).not.toBeInTheDocument()
  })

  it('rolls back "Tengo entrada" toggle on error', async () => {
    mockSetTicketStatus.mockResolvedValue({ error: 'ticket error' })
    render(<AttendanceStatusButtons eventId="e1" currentStatus="going" eventDate={FUTURE_DATE} hasTicket={false} />)

    const ticketBtn = screen.getByRole('button', { name: /Tengo entrada/i })
    await userEvent.click(ticketBtn)

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('ticket error')
    })
    expect(ticketBtn).toHaveAttribute('aria-pressed', 'false')
  })

  describe('location check-in on show day', () => {
    const venueCoords = { lat: -34.5453, lng: -58.4498 }

    function mockGeolocation(impl: Partial<Geolocation>) {
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: impl,
      })
    }

    it('offers check-in on show day when venueCoords and geolocation are available', () => {
      mockGeolocation({ getCurrentPosition: vi.fn() })
      render(
        <AttendanceStatusButtons
          eventId="e1"
          currentStatus="going"
          eventDate={todayDateOnly()}
          venueCoords={venueCoords}
        />,
      )
      expect(screen.getByRole('button', { name: 'Check-in en el venue' })).toBeInTheDocument()
    })

    it('does not offer check-in on future or past days, or when already went', () => {
      mockGeolocation({ getCurrentPosition: vi.fn() })
      const { rerender } = render(
        <AttendanceStatusButtons
          eventId="e1"
          currentStatus="going"
          eventDate={FUTURE_DATE}
          venueCoords={venueCoords}
        />,
      )
      expect(screen.queryByRole('button', { name: 'Check-in en el venue' })).not.toBeInTheDocument()

      rerender(
        <AttendanceStatusButtons
          eventId="e1"
          currentStatus="went"
          eventDate={todayDateOnly()}
          venueCoords={venueCoords}
        />,
      )
      expect(screen.queryByRole('button', { name: 'Check-in en el venue' })).not.toBeInTheDocument()
    })

    it('marks attendance as went when browser location is within venue radius', async () => {
      mockSetAttendanceStatus.mockResolvedValue({ data: { setAttendanceStatus: { error: null } } })
      mockGeolocation({
        getCurrentPosition: (success) =>
          success({ coords: { latitude: -34.5453, longitude: -58.4498 } } as GeolocationPosition),
      })

      render(
        <AttendanceStatusButtons
          eventId="e1"
          currentStatus="going"
          eventDate={todayDateOnly()}
          venueCoords={venueCoords}
        />,
      )

      await userEvent.click(screen.getByRole('button', { name: 'Check-in en el venue' }))

      await waitFor(() => {
        expect(mockSetAttendanceStatus).toHaveBeenCalledWith({ eventId: 'e1', status: 'went' })
      })
      expect(screen.getByRole('button', { name: 'Fui' })).toHaveAttribute('aria-pressed', 'true')
    })

    it('shows notice when outside venue radius and does not mark went', async () => {
      mockGeolocation({
        getCurrentPosition: (success) =>
          success({ coords: { latitude: -34.6, longitude: -58.4498 } } as GeolocationPosition),
      })

      render(
        <AttendanceStatusButtons
          eventId="e1"
          currentStatus="going"
          eventDate={todayDateOnly()}
          venueCoords={venueCoords}
        />,
      )

      await userEvent.click(screen.getByRole('button', { name: 'Check-in en el venue' }))

      expect(screen.getByRole('status')).toHaveTextContent(/cerca del venue/i)
      expect(mockSetAttendanceStatus).not.toHaveBeenCalled()
    })

    it('shows notice when location permission is denied and keeps manual Fui working', async () => {
      mockSetAttendanceStatus.mockResolvedValue({ data: { setAttendanceStatus: { error: null } } })
      mockGeolocation({
        getCurrentPosition: (_success, error) =>
          error?.({ code: 1, message: 'Denied' } as GeolocationPositionError),
      })

      render(
        <AttendanceStatusButtons
          eventId="e1"
          currentStatus="going"
          eventDate={todayDateOnly()}
          venueCoords={venueCoords}
        />,
      )

      await userEvent.click(screen.getByRole('button', { name: 'Check-in en el venue' }))
      expect(screen.getByRole('status')).toHaveTextContent(/No se pudo obtener tu ubicación/i)

      await userEvent.click(screen.getByRole('button', { name: 'Fui' }))
      await waitFor(() => {
        expect(mockSetAttendanceStatus).toHaveBeenCalledWith({ eventId: 'e1', status: 'went' })
      })
    })
  })
})
