// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { todayDateOnly } from '@/src/core/lib/dates'

const mockSetAttendanceStatus = vi.fn()
const mockRemoveAttendance = vi.fn()
const mockSetTicket = vi.fn()
const mockSetTicketStatus = vi.fn()

vi.mock('@/src/domains/events/attendance-actions', () => ({
  setAttendanceStatus: (...args: unknown[]) => mockSetAttendanceStatus(...args),
  removeAttendance: (...args: unknown[]) => mockRemoveAttendance(...args),
  setTicket: (...args: unknown[]) => mockSetTicket(...args),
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
    mockSetAttendanceStatus.mockResolvedValue({})
    render(<AttendanceStatusButtons eventId="e1" currentStatus={null} eventDate={FUTURE_DATE} />)

    await userEvent.click(screen.getByRole('button', { name: 'No voy' }))

    await waitFor(() => {
      expect(mockSetAttendanceStatus).toHaveBeenCalledWith('e1', 'missed')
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
    mockSetAttendanceStatus.mockResolvedValue({})
    render(<AttendanceStatusButtons eventId="e1" currentStatus={null} eventDate={FUTURE_DATE} />)

    await userEvent.click(screen.getByRole('button', { name: 'Voy' }))

    expect(mockSetAttendanceStatus).toHaveBeenCalledWith('e1', 'going')
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Voy' })).toHaveClass('bg-ritual-red')
    })
  })

  it('does not mark the option active when the action returns an error', async () => {
    mockSetAttendanceStatus.mockResolvedValue({ error: 'boom' })
    render(<AttendanceStatusButtons eventId="e1" currentStatus={null} eventDate={FUTURE_DATE} />)

    await userEvent.click(screen.getByRole('button', { name: 'Voy' }))

    await waitFor(() => {
      expect(mockSetAttendanceStatus).toHaveBeenCalled()
    })
    expect(screen.getByRole('button', { name: 'Voy' })).not.toHaveClass('bg-ritual-red')
  })

  it('calls removeAttendance and clears the active state when clicking the already active button', async () => {
    mockRemoveAttendance.mockResolvedValue({})
    render(<AttendanceStatusButtons eventId="e1" currentStatus="going" eventDate={FUTURE_DATE} />)

    const goingBtn = screen.getByRole('button', { name: 'Voy' })
    expect(goingBtn).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(goingBtn)

    expect(mockRemoveAttendance).toHaveBeenCalledWith('e1')
    expect(mockSetAttendanceStatus).not.toHaveBeenCalled()
    await waitFor(() => {
      expect(goingBtn).toHaveAttribute('aria-pressed', 'false')
    })
    expect(goingBtn).not.toHaveClass('bg-ritual-red')
  })

  it('restores the active state when removeAttendance returns an error', async () => {
    mockRemoveAttendance.mockResolvedValue({ error: 'boom' })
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
})
