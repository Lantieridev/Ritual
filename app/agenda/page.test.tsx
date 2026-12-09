import { describe, expect, it, vi, beforeEach } from 'vitest'

const redirectMock = vi.fn()
const listMyEventsMock = vi.fn()

vi.mock('next/navigation', () => ({
  redirect: (...args: unknown[]) => redirectMock(...args),
}))

vi.mock('@/src/domains/events/service', () => ({
  listMyEvents: () => listMyEventsMock(),
}))

vi.mock('@/src/domains/events/components', () => ({
  AgendaView: ({ events }: { events: unknown[] }) => <div data-testid="agenda-view" data-count={events.length} />,
}))

vi.mock('@/src/core/components/layout', () => ({
  PageShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))

import AgendaPage from './page'

describe('AgendaPage', () => {
  beforeEach(() => {
    redirectMock.mockReset()
    listMyEventsMock.mockReset()
  })

  it('renders AgendaView with demo events without redirecting when unauthenticated', async () => {
    listMyEventsMock.mockResolvedValue([{ id: 'demo-1', name: 'Demo Show' }])

    const result = await AgendaPage()

    expect(redirectMock).not.toHaveBeenCalled()
    expect(listMyEventsMock).toHaveBeenCalledTimes(1)
    expect(result).toBeTruthy()
  })
})
