// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const mockSetAttendanceStatus = vi.fn()
const mockRemoveAttendance = vi.fn()

vi.mock('@/src/domains/events/attendance-actions', () => ({
  setAttendanceStatus: (...args: unknown[]) => mockSetAttendanceStatus(...args),
  removeAttendance: (...args: unknown[]) => mockRemoveAttendance(...args),
}))

import { InterestedReminderBanner } from '@/src/domains/events/components/InterestedReminderBanner'

describe('InterestedReminderBanner', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.sessionStorage.clear()
  })

  it('"No voy" keeps the choice as missed so the show stops being suggested', async () => {
    mockSetAttendanceStatus.mockResolvedValue({})
    render(
      <InterestedReminderBanner
        events={[{ id: 'e1', name: 'Duki', date: '2099-05-01', daysLeft: 2 }]}
      />,
    )

    await userEvent.click(screen.getByRole('button', { name: 'No voy' }))

    await waitFor(() => {
      expect(mockSetAttendanceStatus).toHaveBeenCalledWith('e1', 'missed')
    })
    expect(mockRemoveAttendance).not.toHaveBeenCalled()
  })
})
