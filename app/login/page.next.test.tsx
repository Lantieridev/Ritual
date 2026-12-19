// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'

const redirectMock = vi.fn()
const getUserMock = vi.fn()

vi.mock('next/navigation', () => ({
  redirect: (...args: unknown[]) => redirectMock(...args),
}))

vi.mock('@/src/core/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: () => getUserMock() } }),
}))

vi.mock('@/src/core/auth/demo-account', () => ({
  getDemoCredentials: () => null,
}))

vi.mock('@/src/domains/auth/components', () => ({
  LoginForm: ({ next }: { next?: string }) => <form data-testid="login-form" data-next={next ?? ''} />,
  DemoLoginButton: () => <button type="button">Demo</button>,
  SocialLoginButtons: ({ nextPath }: { nextPath?: string | null }) => <div data-testid="social" data-next={nextPath ?? ''} />,
}))

import LoginPage from './page'

describe('LoginPage next path', () => {
  beforeEach(() => {
    redirectMock.mockReset()
    getUserMock.mockReset().mockResolvedValue({ data: { user: null } })
  })

  it('hands the validated next path to the password form and the social buttons', async () => {
    render(await LoginPage({ searchParams: Promise.resolve({ next: '/profile' }) }))

    expect(screen.getByTestId('login-form')).toHaveAttribute('data-next', '/profile')
    expect(screen.getByTestId('social')).toHaveAttribute('data-next', '/profile')
  })

  it('drops an external next', async () => {
    render(await LoginPage({ searchParams: Promise.resolve({ next: '//evil.example' }) }))

    expect(screen.getByTestId('login-form')).toHaveAttribute('data-next', '/')
  })

  it('sends an already signed-in user to next instead of home', async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: 'u1' } } })
    redirectMock.mockImplementation(() => {
      throw new Error('NEXT_REDIRECT')
    })

    await expect(LoginPage({ searchParams: Promise.resolve({ next: '/profile' }) })).rejects.toThrow('NEXT_REDIRECT')
    expect(redirectMock).toHaveBeenCalledWith('/profile')
  })
})
