// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../actions', () => ({
  followUserAction: vi.fn(async () => ({})),
  unfollowUserAction: vi.fn(async () => ({})),
  reportUserProfileAction: vi.fn(async () => ({ reported: true })),
}))

import { PublicProfileActions } from './PublicProfileActions'

describe('PublicProfileActions', () => {
  it('toggles follow state and allows reporting a profile', async () => {
    render(<PublicProfileActions targetUserId="u-2" initialFollowing={false} />)

    const followBtn = screen.getByRole('button', { name: /seguir/i })
    fireEvent.click(followBtn)
    expect(await screen.findByRole('button', { name: /siguiendo/i })).toBeInTheDocument()

    const reportBtn = screen.getByRole('button', { name: /reportar/i })
    fireEvent.click(reportBtn)
    expect(await screen.findByText(/reporte enviado/i)).toBeInTheDocument()
  })
})
