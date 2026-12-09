// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const mockSetSeen = vi.fn()

vi.mock('urql', async () => {
  const actual = await vi.importActual<typeof import('urql')>('urql')
  return { ...actual, useMutation: () => [{ fetching: false }, mockSetSeen] }
})

import { FestivalArtistSeenToggle } from '@/src/domains/festivals/components/FestivalArtistSeenToggle'

describe('FestivalArtistSeenToggle', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockSetSeen.mockResolvedValue({ data: { setFestivalArtistSeen: { success: true } } })
  })

  it('marks an unseen artist and sends seen=true', async () => {
    render(<FestivalArtistSeenToggle festivalId="f1" artistId="a1" artistName="Divididos" initialSeen={false} />)
    const button = screen.getByRole('button', { name: /Marcar como visto: Divididos/ })
    expect(button).toHaveAttribute('aria-pressed', 'false')

    await userEvent.click(button)

    expect(mockSetSeen).toHaveBeenCalledWith({ festivalId: 'f1', artistId: 'a1', seen: true })
    await waitFor(() => expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'true'))
  })

  it('unmarks a seen artist and sends seen=false', async () => {
    render(<FestivalArtistSeenToggle festivalId="f1" artistId="a1" artistName="Divididos" initialSeen />)
    await userEvent.click(screen.getByRole('button', { name: /Desmarcar: Divididos/ }))
    expect(mockSetSeen).toHaveBeenCalledWith({ festivalId: 'f1', artistId: 'a1', seen: false })
  })

  it('rolls back and shows the error when saving fails', async () => {
    mockSetSeen.mockResolvedValue({ data: { setFestivalArtistSeen: { success: false, error: 'boom' } } })
    render(<FestivalArtistSeenToggle festivalId="f1" artistId="a1" artistName="Divididos" initialSeen={false} />)
    await userEvent.click(screen.getByRole('button'))
    expect(await screen.findByRole('alert')).toHaveTextContent('boom')
    expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'false')
  })
})
