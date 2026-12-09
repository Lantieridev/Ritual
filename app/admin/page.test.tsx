// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/src/core/auth/moderator-guard', () => ({
  requireModeratorPage: vi.fn(async () => ({ user: { id: 'mod-1' }, role: 'moderador' })),
}))

vi.mock('@/src/graphql/client', () => ({
  getClient: () => ({
    query: () => ({
      toPromise: async () => ({
        data: {
          unverifiedArtists: [{ id: 'a1' }, { id: 'a2' }],
          unverifiedVenues: [{ id: 'v1' }],
          unverifiedEvents: [],
        },
      }),
    }),
  }),
}))

import AdminIndex from './page'

describe('AdminIndex', () => {
  it('renders pending counts for artists, venues, and events with links to each queue', async () => {
    const ui = await AdminIndex()
    render(ui)

    expect(screen.getByRole('heading', { name: /sala de máquinas|moderación/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /artistas/i })).toHaveAttribute('href', '/admin/moderacion/artistas')
    expect(screen.getByRole('link', { name: /sedes/i })).toHaveAttribute('href', '/admin/moderacion/sedes')
    expect(screen.getByRole('link', { name: /eventos/i })).toHaveAttribute('href', '/admin/moderacion/eventos')
    expect(screen.getByText('2')).toBeInTheDocument()
    expect(screen.getByText('1')).toBeInTheDocument()
    expect(screen.getByText('0')).toBeInTheDocument()
  })
})
