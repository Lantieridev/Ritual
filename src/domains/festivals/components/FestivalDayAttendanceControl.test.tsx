// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { FestivalDayAttendanceControl } from './FestivalDayAttendanceControl'

const setAttendanceStatusMock = vi.fn()
const removeAttendanceMock = vi.fn()
const setTicketMock = vi.fn()

vi.mock('@/src/domains/events/attendance-actions', () => ({
    setAttendanceStatus: (...args: unknown[]) => setAttendanceStatusMock(...args),
    removeAttendance: (...args: unknown[]) => removeAttendanceMock(...args),
    setTicket: (...args: unknown[]) => setTicketMock(...args),
}))

describe('FestivalDayAttendanceControl', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        setAttendanceStatusMock.mockResolvedValue({})
        removeAttendanceMock.mockResolvedValue({})
        setTicketMock.mockResolvedValue({})
    })

    it('renders future labels ("Me interesa", "Voy") and calls setAttendanceStatus with eventId', async () => {
        render(
            <FestivalDayAttendanceControl
                eventId="evt-1"
                eventDate="2099-05-01T20:00:00Z"
                ticketMode="day"
                hasPass={false}
            />
        )

        const interestedBtn = screen.getByRole('button', { name: 'Me interesa' })
        const goingBtn = screen.getByRole('button', { name: 'Voy' })
        expect(interestedBtn).toBeInTheDocument()
        expect(goingBtn).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Fui' })).not.toBeInTheDocument()

        fireEvent.click(goingBtn)
        await waitFor(() => {
            expect(setAttendanceStatusMock).toHaveBeenCalledWith('evt-1', 'going')
        })
    })

    it('renders past labels ("Fui", "No fui") and calls setAttendanceStatus', async () => {
        render(
            <FestivalDayAttendanceControl
                eventId="evt-2"
                eventDate="2020-05-01T20:00:00Z"
                ticketMode="day"
                hasPass={false}
            />
        )

        const wentBtn = screen.getByRole('button', { name: 'Fui' })
        const missedBtn = screen.getByRole('button', { name: 'No fui' })
        expect(wentBtn).toBeInTheDocument()
        expect(missedBtn).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Voy' })).not.toBeInTheDocument()

        fireEvent.click(wentBtn)
        await waitFor(() => {
            expect(setAttendanceStatusMock).toHaveBeenCalledWith('evt-2', 'went')
        })
    })

    it('shows "Tengo entrada" toggle in day mode when going/went and calls setTicket', async () => {
        render(
            <FestivalDayAttendanceControl
                eventId="evt-1"
                eventDate="2099-05-01T20:00:00Z"
                initialStatus="going"
                initialHasTicket={false}
                ticketMode="day"
                hasPass={false}
            />
        )

        const ticketBtn = screen.getByRole('button', { name: 'Tengo entrada' })
        fireEvent.click(ticketBtn)
        await waitFor(() => {
            expect(setTicketMock).toHaveBeenCalledWith('evt-1', true)
        })
    })

    it('shows "Abono" instead of per-day ticket toggle when hasPass is true', () => {
        render(
            <FestivalDayAttendanceControl
                eventId="evt-1"
                eventDate="2099-05-01T20:00:00Z"
                initialStatus="going"
                initialHasTicket={true}
                ticketMode="pass"
                hasPass={true}
            />
        )

        expect(screen.getByText('Abono')).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Tengo entrada' })).not.toBeInTheDocument()
    })

    it('calls removeAttendance when clicking the active status button', async () => {
        render(
            <FestivalDayAttendanceControl
                eventId="evt-1"
                eventDate="2099-05-01T20:00:00Z"
                initialStatus="interested"
                ticketMode="day"
                hasPass={false}
            />
        )

        fireEvent.click(screen.getByRole('button', { name: 'Me interesa' }))
        await waitFor(() => {
            expect(removeAttendanceMock).toHaveBeenCalledWith('evt-1')
        })
    })
})
