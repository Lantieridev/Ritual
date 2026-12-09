// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { SocialLoginButtons } from './SocialLoginButtons'
import { getEnabledOAuthProviders, buildOAuthRedirectTo } from '@/src/core/auth/oauth'

const signInWithOAuthMock = vi.fn()

vi.mock('@/src/core/lib/supabase/client', () => ({
    createClient: () => ({
        auth: {
            signInWithOAuth: signInWithOAuthMock,
        },
    }),
}))

let mockLocale: 'es-AR' | 'en' = 'es-AR'

vi.mock('@/src/core/i18n/client', async () => {
    const { esAR } = await import('@/src/core/i18n/dictionaries/es-AR')
    const { en } = await import('@/src/core/i18n/dictionaries/en')
    return {
        useDictionary: () => (mockLocale === 'en' ? en : esAR),
    }
})

describe('oauth helpers', () => {
    it('returns empty array when NEXT_PUBLIC_OAUTH_PROVIDERS is unset or empty', () => {
        expect(getEnabledOAuthProviders(undefined)).toEqual([])
        expect(getEnabledOAuthProviders('')).toEqual([])
        expect(getEnabledOAuthProviders('   ')).toEqual([])
    })

    it('parses, deduplicates, and filters supported providers', () => {
        expect(getEnabledOAuthProviders('Google, facebook, unknown, apple, google, github')).toEqual([
            'google',
            'facebook',
            'apple',
            'github',
        ])
    })

    it('builds safe redirectTo URLs', () => {
        expect(buildOAuthRedirectTo('https://ritual.app')).toBe('https://ritual.app/auth/callback')
        expect(buildOAuthRedirectTo('https://ritual.app', '/events/1')).toBe(
            'https://ritual.app/auth/callback?next=%2Fevents%2F1'
        )
        expect(buildOAuthRedirectTo('https://ritual.app', '//evil.com')).toBe(
            'https://ritual.app/auth/callback'
        )
    })
})

describe('SocialLoginButtons', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        mockLocale = 'es-AR'
    })

    it('renders nothing when no providers are enabled', () => {
        const { container } = render(<SocialLoginButtons enabledProviders={[]} />)
        expect(container.firstChild).toBeNull()
    })

    it('renders enabled provider buttons in Spanish by default', () => {
        render(<SocialLoginButtons enabledProviders={['google', 'facebook', 'apple']} />)

        expect(screen.getByRole('button', { name: 'Continuar con Google' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Continuar con Facebook' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Continuar con Apple' })).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: /GitHub/i })).not.toBeInTheDocument()
    })

    it('renders English labels when locale is en', () => {
        mockLocale = 'en'
        render(<SocialLoginButtons enabledProviders={['google', 'github']} />)

        expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Continue with GitHub' })).toBeInTheDocument()
    })

    it('calls signInWithOAuth with PKCE callback URL when clicked', async () => {
        signInWithOAuthMock.mockResolvedValue({ error: null })
        render(<SocialLoginButtons enabledProviders={['google']} nextPath="/agenda" />)

        const btn = screen.getByRole('button', { name: 'Continuar con Google' })
        fireEvent.click(btn)

        await waitFor(() => {
            expect(signInWithOAuthMock).toHaveBeenCalledWith({
                provider: 'google',
                options: {
                    redirectTo: `${window.location.origin}/auth/callback?next=%2Fagenda`,
                },
            })
        })
    })

    it('shows an accessible error alert when signInWithOAuth fails', async () => {
        signInWithOAuthMock.mockResolvedValue({ error: { message: 'Provider disabled' } })
        render(<SocialLoginButtons enabledProviders={['facebook']} />)

        fireEvent.click(screen.getByRole('button', { name: 'Continuar con Facebook' }))

        await waitFor(() => {
            expect(screen.getByRole('alert')).toHaveTextContent(
                'No pudimos iniciar sesión con ese proveedor. Probá de nuevo.'
            )
        })
    })
})
