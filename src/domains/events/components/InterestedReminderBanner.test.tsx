// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const mockExecute = vi.fn()

vi.mock('urql', async (importOriginal) => {
  const actual = await importOriginal<typeof import('urql')>()
  return {
    ...actual,
    useMutation: () => [{ fetching: false }, mockExecute],
  }
})

import { InterestedReminderBanner } from '@/src/domains/events/components/InterestedReminderBanner'

describe('InterestedReminderBanner', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.sessionStorage.clear()
  })

  it('"No voy" keeps the choice as missed so the show stops being suggested', async () => {
    mockExecute.mockResolvedValue({ data: { setAttendanceStatus: { error: null } } })
    render(
      <InterestedReminderBanner
        events={[{ id: 'e1', name: 'Duki', date: '2099-05-01', daysLeft: 2 }]}
      />,
    )

    await userEvent.click(screen.getByRole('button', { name: 'No voy' }))

    await waitFor(() => {
      expect(mockExecute).toHaveBeenCalledWith({ eventId: 'e1', status: 'missed' })
    })
  })
})
