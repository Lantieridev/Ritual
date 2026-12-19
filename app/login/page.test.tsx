// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'

const redirectMock = vi.fn()
const getUserMock = vi.fn()
const getDemoCredentialsMock = vi.fn()

vi.mock('next/navigation', () => ({
  redirect: (...args: unknown[]) => redirectMock(...args),
}))

vi.mock('@/src/core/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: () => getUserMock() } }),
}))

vi.mock('@/src/core/auth/demo-account', () => ({
  getDemoCredentials: () => getDemoCredentialsMock(),
}))

vi.mock('@/src/domains/auth/components', () => ({
  LoginForm: () => <form data-testid="login-form" />,
  DemoLoginButton: () => <button type="button">Demo</button>,
  SocialLoginButtons: () => <div data-testid="social" />,
}))

import LoginPage from './page'

async function renderPage(params: Record<string, string>) {
  render(await LoginPage({ searchParams: Promise.resolve(params) }))
}

describe('LoginPage', () => {
  beforeEach(() => {
    redirectMock.mockReset()
    getUserMock.mockReset().mockResolvedValue({ data: { user: null } })
    getDemoCredentialsMock.mockReset().mockReturnValue({ email: 'demo@example.com', password: 'x' })
  })

  it('tells the user to wait when the demo login was rate limited', async () => {
    await renderPage({ demo: 'rate_limited' })

    expect(screen.getByRole('alert')).toHaveTextContent('Demasiados intentos. Esperá un minuto e intentá de nuevo.')
  })

  it('still explains when the demo account is unavailable', async () => {
    await renderPage({ demo: 'unavailable' })

    expect(screen.getByRole('alert')).toHaveTextContent('La cuenta demo no está disponible ahora.')
  })

  it('shows no demo alert without a demo outcome', async () => {
    await renderPage({})

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
