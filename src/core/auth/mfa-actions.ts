'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/src/core/lib/supabase/server'
import {
    INVALID_CODE_FORMAT_MESSAGE,
    canManageMfa,
    hasVerifiedFactor,
    parseTotpCode,
    safeNextPath,
    sanitizeMfaError,
} from '@/src/core/auth/mfa'

export type MfaFormState = { error: string } | { success: string } | null
export type MfaEnrollment = { factorId: string; qrCode: string; secret: string }
export type MfaEnrollmentResult = { error: string } | MfaEnrollment

const DEMO_MFA_MESSAGE = 'La cuenta demo no puede activar la verificación en dos pasos.'
const NOT_SIGNED_IN_MESSAGE = 'Iniciá sesión para continuar.'
const NO_FACTOR_MESSAGE = 'Esta cuenta no tiene la verificación en dos pasos activada.'
const FRIENDLY_NAME = 'Ritual'

async function currentUser() {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    return { supabase, user }
}

/** First verified TOTP factor of the signed-in user, or null. */
async function findVerifiedTotp(supabase: Awaited<ReturnType<typeof createClient>>) {
    const { data, error } = await supabase.auth.mfa.listFactors()
    if (error) return { factor: null, error }
    return { factor: data.totp[0] ?? null, error: null }
}

/**
 * Step 1 of enrollment: creates an unverified TOTP factor and returns the QR
 * (an SVG data URI) and the secret. The factor stays inert until a code is
 * confirmed. The demo account is rejected here, on the server.
 */
export async function startTotpEnrollment(): Promise<MfaEnrollmentResult> {
    const { supabase, user } = await currentUser()
    if (!user) return { error: NOT_SIGNED_IN_MESSAGE }
    if (!canManageMfa(user)) return { error: DEMO_MFA_MESSAGE }
    if (hasVerifiedFactor(user)) return { error: 'La verificación en dos pasos ya está activada.' }

    // An abandoned attempt leaves an unverified factor behind; clear it so the
    // friendly name stays unique and the factor limit is not consumed.
    const listed = await supabase.auth.mfa.listFactors()
    if (listed.error) return { error: sanitizeMfaError(listed.error) }
    for (const factor of listed.data.all) {
        if (factor.factor_type === 'totp' && factor.status === 'unverified') {
            await supabase.auth.mfa.unenroll({ factorId: factor.id })
        }
    }

    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: FRIENDLY_NAME })
    if (error || !data) return { error: sanitizeMfaError(error) }

    return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret }
}

/** Step 2 of enrollment: the first code proves the app holds the secret. */
export async function confirmTotpEnrollment(factorId: string, rawCode: string): Promise<{ error: string } | { success: string }> {
    const { supabase, user } = await currentUser()
    if (!user) return { error: NOT_SIGNED_IN_MESSAGE }
    if (!canManageMfa(user)) return { error: DEMO_MFA_MESSAGE }

    const code = parseTotpCode(rawCode)
    if (!code) return { error: INVALID_CODE_FORMAT_MESSAGE }
    if (typeof factorId !== 'string' || !factorId) return { error: sanitizeMfaError(null) }

    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code })
    if (error) return { error: sanitizeMfaError(error) }

    revalidatePath('/', 'layout')
    return { success: 'Verificación en dos pasos activada.' }
}

/** Login step 2: password already accepted (aal1), now the 6-digit code (aal2). */
export async function verifyLoginCode(prevState: MfaFormState, formData: FormData): Promise<MfaFormState> {
    const { supabase, user } = await currentUser()
    if (!user) redirect('/login')

    const next = safeNextPath(formData.get('next'))
    const code = parseTotpCode(formData.get('code'))
    if (!code) return { error: INVALID_CODE_FORMAT_MESSAGE }

    const { factor, error: listError } = await findVerifiedTotp(supabase)
    if (listError) return { error: sanitizeMfaError(listError) }
    if (!factor) redirect(next)

    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code })
    if (error) return { error: sanitizeMfaError(error) }

    revalidatePath('/', 'layout')
    redirect(next)
}

/**
 * Turns two-step verification off. Needs a fresh code even though the session
 * is already aal2: the code is verified again right before the unenroll.
 */
export async function disableTotp(prevState: MfaFormState, formData: FormData): Promise<MfaFormState> {
    const { supabase, user } = await currentUser()
    if (!user) return { error: NOT_SIGNED_IN_MESSAGE }
    if (!canManageMfa(user)) return { error: DEMO_MFA_MESSAGE }

    const code = parseTotpCode(formData.get('code'))
    if (!code) return { error: INVALID_CODE_FORMAT_MESSAGE }

    const { factor, error: listError } = await findVerifiedTotp(supabase)
    if (listError) return { error: sanitizeMfaError(listError) }
    if (!factor) return { error: NO_FACTOR_MESSAGE }

    const verified = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code })
    if (verified.error) return { error: sanitizeMfaError(verified.error) }

    const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id })
    if (error) return { error: sanitizeMfaError(error) }

    // Drop the aal2 claim right away instead of waiting for the next refresh.
    await supabase.auth.refreshSession()
    revalidatePath('/', 'layout')
    return { success: 'Verificación en dos pasos desactivada.' }
}
