import { redirect } from 'next/navigation'
import { createClient } from '@/src/core/lib/supabase/server'
import { LoginForm, DemoLoginButton, SocialLoginButtons } from '@/src/domains/auth/components'
import { getDemoCredentials } from '@/src/core/auth/demo-account'
import { safeNextPath } from '@/src/core/auth/mfa'

export const metadata = { title: 'Ingresar | RITUAL' }

export default async function LoginPage({ searchParams }: { searchParams?: Promise<{ demo?: string; error?: string; next?: string }> }) {
    const params = searchParams ? await searchParams : {}
    const next = safeNextPath(params.next)
    const demoAvailable = getDemoCredentials() !== null
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (user) {
        redirect(next)
    }

    return (
        <main className="min-h-screen flex items-center justify-center bg-ritual-bg px-6 py-24">
            <div className="w-full max-w-sm">
                <div className="border border-ritual-border bg-ritual-panel-2 p-8 border-b-[3px] border-b-ritual-red">
                    <p className="font-label text-ritual-micro tracking-[0.3em] uppercase text-ritual-red-hover mb-1">Entrada válida</p>
                    <h1 className="font-display text-4xl uppercase text-ritual-bone mb-6">Ingresar</h1>
                    {demoAvailable && (
                        <div className="mb-6 border-b border-dashed border-ritual-border pb-6 space-y-2">
                            <DemoLoginButton />
                            <p className="font-label text-ritual-micro tracking-[0.1em] uppercase text-ritual-gray-text text-center">
                                Una cuenta de muestra con datos inventados: mirá todo sin registrarte.
                            </p>
                            {params.demo === 'unavailable' && (
                                <p role="alert" className="font-body text-sm text-ritual-red-hover text-center">
                                    La cuenta demo no está disponible ahora. Probá de nuevo en un rato.
                                </p>
                            )}
                            {params.demo === 'rate_limited' && (
                                <p role="alert" className="font-body text-sm text-ritual-red-hover text-center">
                                    Demasiados intentos. Esperá un minuto e intentá de nuevo.
                                </p>
                            )}
                        </div>
                    )}
                    {demoAvailable && <p className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-4">O ingresá con tu cuenta</p>}
                    {params.error && (
                        <p role="alert" className="mb-4 border border-ritual-red/20 bg-ritual-red/10 p-3 font-body text-sm text-ritual-red-hover">
                            {params.error === 'oauth_cancelled'
                                ? 'Cancelaste el inicio de sesión. Podés intentar de nuevo cuando quieras.'
                                : params.error}
                        </p>
                    )}
                    <LoginForm next={next} />
                    <div className="mt-5">
                        <SocialLoginButtons nextPath={next} />
                    </div>
                </div>
                <div className="border-t border-dashed border-ritual-border mt-0" />
            </div>
        </main>
    )
}
