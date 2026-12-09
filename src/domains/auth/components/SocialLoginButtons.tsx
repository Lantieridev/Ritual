'use client'

import { useState } from 'react'
import { createClient } from '@/src/core/lib/supabase/client'
import { useDictionary } from '@/src/core/i18n/client'
import {
    buildOAuthRedirectTo,
    getEnabledOAuthProviders,
    type OAuthProviderId,
} from '@/src/core/auth/oauth'

export interface SocialLoginButtonsProps {
    /** Optional override for enabled providers (defaults to NEXT_PUBLIC_OAUTH_PROVIDERS). */
    enabledProviders?: readonly OAuthProviderId[]
    /** Optional internal path to return to after OAuth callback. */
    nextPath?: string | null
}

function GoogleIcon() {
    return (
        <svg aria-hidden="true" className="h-5 w-5 shrink-0" viewBox="0 0 24 24">
            <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
        </svg>
    )
}

function FacebookIcon() {
    return (
        <svg aria-hidden="true" className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="currentColor">
            <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.971H15.83c-1.491 0-1.956.93-1.956 1.886v2.267h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073Z" />
        </svg>
    )
}

function AppleIcon() {
    return (
        <svg aria-hidden="true" className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="currentColor">
            <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.08ZM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25Z" />
        </svg>
    )
}

function GithubIcon() {
    return (
        <svg aria-hidden="true" className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="currentColor">
            <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z"
            />
        </svg>
    )
}

interface ProviderStyle {
    className: string
    icon: () => React.ReactNode
}

const PROVIDER_STYLES: Record<OAuthProviderId, ProviderStyle> = {
    // Google Identity Branding Guidelines: white surface, #1F1F1F text, #747775 border
    google: {
        className: 'bg-[#FFFFFF] text-[#1F1F1F] border border-[#747775] hover:bg-[#F8F9FA]',
        icon: GoogleIcon,
    },
    // Meta / Facebook Login Brand Guidelines: #1877F2 surface, white text
    facebook: {
        className: 'bg-[#1877F2] text-[#FFFFFF] border border-[#1877F2] hover:bg-[#166FE5]',
        icon: FacebookIcon,
    },
    // Apple HIG Sign in with Apple: black surface, white text
    apple: {
        className: 'bg-[#000000] text-[#FFFFFF] border border-white/25 hover:bg-[#141414]',
        icon: AppleIcon,
    },
    // GitHub Logos and Usage: #24292F surface, white text
    github: {
        className: 'bg-[#24292F] text-[#FFFFFF] border border-white/15 hover:bg-[#32383F]',
        icon: GithubIcon,
    },
}

export function SocialLoginButtons({ enabledProviders, nextPath }: SocialLoginButtonsProps) {
    const t = useDictionary()
    const [loadingProvider, setLoadingProvider] = useState<OAuthProviderId | null>(null)
    const [error, setError] = useState<string | null>(null)

    const providers = enabledProviders ?? getEnabledOAuthProviders()
    if (providers.length === 0) return null

    const labels: Record<OAuthProviderId, string> = {
        google: t.auth.oauth.continueWithGoogle,
        facebook: t.auth.oauth.continueWithFacebook,
        apple: t.auth.oauth.continueWithApple,
        github: t.auth.oauth.continueWithGithub,
    }

    async function handleOAuth(provider: OAuthProviderId) {
        setError(null)
        setLoadingProvider(provider)
        try {
            const supabase = createClient()
            const redirectTo = buildOAuthRedirectTo(window.location.origin, nextPath)
            const { error: oauthError } = await supabase.auth.signInWithOAuth({
                provider,
                options: { redirectTo },
            })
            if (oauthError) {
                setError(t.auth.oauth.errorGeneric)
                setLoadingProvider(null)
            }
        } catch {
            setError(t.auth.oauth.errorGeneric)
            setLoadingProvider(null)
        }
    }

    return (
        <div className="space-y-3" role="group" aria-label={t.auth.oauth.divider}>
            <div className="relative flex items-center py-1">
                <div className="grow border-t border-dashed border-ritual-border" />
                <span className="mx-3 shrink font-label text-ritual-micro tracking-[0.18em] uppercase text-ritual-gray-text">
                    {t.auth.oauth.divider}
                </span>
                <div className="grow border-t border-dashed border-ritual-border" />
            </div>

            <div className="space-y-2.5">
                {providers.map((provider) => {
                    const style = PROVIDER_STYLES[provider]
                    const Icon = style.icon
                    const isLoading = loadingProvider === provider
                    const label = labels[provider]

                    return (
                        <button
                            key={provider}
                            type="button"
                            onClick={() => handleOAuth(provider)}
                            disabled={loadingProvider !== null}
                            aria-busy={isLoading}
                            data-provider={provider}
                            className={`flex w-full items-center justify-center gap-3 rounded-sm px-4 py-2.5 font-body text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ritual-red disabled:cursor-not-allowed disabled:opacity-60 ${style.className}`}
                        >
                            <Icon />
                            <span>{isLoading ? t.auth.oauth.redirecting : label}</span>
                        </button>
                    )
                })}
            </div>

            {error && (
                <p
                    role="alert"
                    className="border border-ritual-red/20 bg-ritual-red/10 p-3 font-body text-sm text-ritual-red-hover"
                >
                    {error}
                </p>
            )}
        </div>
    )
}
