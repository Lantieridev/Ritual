// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('next/navigation', () => ({ redirect: vi.fn() }))

vi.mock('@/src/core/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }),
}))

vi.mock('@/src/core/auth/demo-account', () => ({ getDemoCredentials: () => null }))

vi.mock('@/src/domains/auth/components', () => ({
  LoginForm: () => <form />,
  DemoLoginButton: () => null,
  SocialLoginButtons: () => null,
}))

import LoginPage from './page'

describe('LoginPage error param', () => {
  it('does not render attacker-supplied text from ?error=', async () => {
    const injected = 'Tu cuenta fue suspendida. Escribí a soporte@evil.example'
    render(await LoginPage({ searchParams: Promise.resolve({ error: injected }) }))

    expect(screen.queryByText(injected)).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Ocurrió un error inesperado. Intentá de nuevo.')
  })

  it('renders a message the auth callback sends', async () => {
    render(await LoginPage({ searchParams: Promise.resolve({ error: 'Confirmá tu email antes de iniciar sesión.' }) }))

    expect(screen.getByRole('alert')).toHaveTextContent('Confirmá tu email antes de iniciar sesión.')
  })
})
