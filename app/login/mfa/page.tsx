import { redirect } from 'next/navigation'
import { createClient } from '@/src/core/lib/supabase/server'
import { MfaChallengeForm } from '@/src/domains/auth/components'
import { getAssuranceLevel, requiresMfaChallenge, safeNextPath } from '@/src/core/auth/mfa'

export const metadata = {
    title: 'Verificación en dos pasos | RITUAL',
}

export default async function MfaChallengePage({ searchParams }: { searchParams?: Promise<{ next?: string }> }) {
    const params = searchParams ? await searchParams : {}
    const next = safeNextPath(params.next)
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) redirect('/login')
    // Nothing to challenge (no factor, or already aal2): move on.
    if (!requiresMfaChallenge(user, await getAssuranceLevel(supabase))) redirect(next)

    return (
        <main className="min-h-screen flex items-center justify-center bg-ritual-bg px-6 py-24">
            <div className="w-full max-w-sm">
                <div className="border border-ritual-border bg-ritual-panel-2 p-8 border-b-[3px] border-b-ritual-red">
                    <p className="font-label text-ritual-micro tracking-[0.3em] uppercase text-ritual-red-hover mb-1">Segundo control</p>
                    <h1 className="font-display text-4xl uppercase text-ritual-bone mb-2">Verificación</h1>
                    <p className="font-body text-sm text-ritual-gray-text mb-6">
                        Ingresá el código de 6 dígitos de tu app de autenticación para terminar de entrar.
                    </p>
                    <MfaChallengeForm next={next} />
                </div>
            </div>
        </main>
    )
}
