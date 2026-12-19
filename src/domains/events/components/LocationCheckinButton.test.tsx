// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import { LocationCheckinButton } from './LocationCheckinButton'

const mockSetAttendanceStatus = vi.fn()
const mockRemoveAttendance = vi.fn()

vi.mock('@/src/domains/events/attendance-actions', () => ({
  setAttendanceStatus: (...args: unknown[]) => mockSetAttendanceStatus(...args),
  removeAttendance: (...args: unknown[]) => mockRemoveAttendance(...args),
}))

describe('LocationCheckinButton', () => {
  const today = new Date().toISOString().slice(0, 10)
  const venueLat = -34.602
  const venueLng = -58.3685
  let mockGetCurrentPosition: ReturnType<typeof vi.fn>

  beforeEach(() => {
    mockSetAttendanceStatus.mockReset().mockResolvedValue({ success: true })
    mockRemoveAttendance.mockReset().mockResolvedValue({ success: true })
    mockGetCurrentPosition = vi.fn()
    Object.defineProperty(navigator, 'geolocation', {
      value: { getCurrentPosition: mockGetCurrentPosition },
      configurable: true,
    })
  })

  afterEach(() => {
    cleanup()
  })

  it('does not render when it is not show day', () => {
    const { container } = render(
      <LocationCheckinButton
        eventId="evt-1"
        eventDate="2020-01-01"
        venueLat={venueLat}
        venueLng={venueLng}
        currentStatus={null}
      />
    )
    expect(container.firstChild).toBeNull()
  })

  it('does not render when venue coordinates are missing', () => {
    const { container } = render(
      <LocationCheckinButton
        eventId="evt-1"
        eventDate={today}
        venueLat={null}
        venueLng={null}
        currentStatus={null}
      />
    )
    expect(container.firstChild).toBeNull()
  })

  it('does not request geolocation permission on mount', () => {
    render(
      <LocationCheckinButton
        eventId="evt-1"
        eventDate={today}
        venueLat={venueLat}
        venueLng={venueLng}
        currentStatus={null}
      />
    )
    expect(mockGetCurrentPosition).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: /check-in/i })).toBeTruthy()
  })

  it('marks attendance as went when within venue radius and allows undo', async () => {
    const onStatusChange = vi.fn()
    mockGetCurrentPosition.mockImplementation((success) => {
      success({ coords: { latitude: venueLat, longitude: venueLng } })
    })

    render(
      <LocationCheckinButton
        eventId="evt-1"
        eventDate={today}
        venueLat={venueLat}
        venueLng={venueLng}
        currentStatus="going"
        onStatusChange={onStatusChange}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /check-in/i }))

    await waitFor(() => {
      expect(mockSetAttendanceStatus).toHaveBeenCalledWith('evt-1', 'went')
      expect(onStatusChange).toHaveBeenCalledWith('went')
    })

    const undoBtn = screen.getByRole('button', { name: /deshacer/i })
    fireEvent.click(undoBtn)

    await waitFor(() => {
      expect(mockSetAttendanceStatus).toHaveBeenCalledWith('evt-1', 'going')
      expect(onStatusChange).toHaveBeenCalledWith('going')
    })
  })

  it('shows out-of-range message when user is outside venue radius', async () => {
    mockGetCurrentPosition.mockImplementation((success) => {
      success({ coords: { latitude: -34.5, longitude: -58.3 } })
    })

    render(
      <LocationCheckinButton
        eventId="evt-1"
        eventDate={today}
        venueLat={venueLat}
        venueLng={venueLng}
        currentStatus={null}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /check-in/i }))

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toMatch(/cerca/i)
    })
    expect(mockSetAttendanceStatus).not.toHaveBeenCalled()
  })

  it('shows permission-denied message and leaves manual Fui available', async () => {
    mockGetCurrentPosition.mockImplementation((_success, error) => {
      error({ code: 1, PERMISSION_DENIED: 1 })
    })

    render(
      <LocationCheckinButton
        eventId="evt-1"
        eventDate={today}
        venueLat={venueLat}
        venueLng={venueLng}
        currentStatus={null}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /check-in/i }))

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toMatch(/manual/i)
    })
    expect(mockSetAttendanceStatus).not.toHaveBeenCalled()
  })
})
