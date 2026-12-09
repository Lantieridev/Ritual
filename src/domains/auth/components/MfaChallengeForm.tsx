'use client'

import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { verifyLoginCode } from '@/src/core/auth/mfa-actions'
import { signout } from '@/src/core/auth/actions'

function SubmitButton() {
    const { pending } = useFormStatus()
    return (
        <button
            type="submit"
            disabled={pending}
            className="w-full bg-ritual-red px-4 py-3 font-figure text-xl tracking-wide text-ritual-bone transition-colors hover:bg-ritual-red-hover disabled:opacity-50"
        >
            {pending ? 'Verificando…' : 'Verificar'}
        </button>
    )
}

export function MfaChallengeForm({ next }: { next: string }) {
    const [state, action] = useActionState(verifyLoginCode, null)

    return (
        <div className="space-y-5">
            <form action={action} className="space-y-5">
                <input type="hidden" name="next" value={next} />
                <div className="space-y-1.5">
                    <label className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text" htmlFor="code">
                        Código de 6 dígitos
                    </label>
                    <input
                        id="code"
                        name="code"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9 ]*"
                        maxLength={7}
                        required
                        autoFocus
                        autoComplete="one-time-code"
                        className="w-full border-0 border-b border-ritual-border bg-transparent px-0 py-2 font-figure text-2xl tracking-[0.3em] text-ritual-bone placeholder-ritual-gray-mid focus:border-ritual-red focus:outline-none"
                        placeholder="000000"
                    />
                </div>

                {state && 'error' in state && (
                    <p role="alert" className="font-body text-sm text-ritual-red-hover bg-ritual-red/10 border border-ritual-red/20 p-3">
                        {state.error}
                    </p>
                )}

                <SubmitButton />
            </form>

            <form action={signout} className="text-center">
                <button type="submit" className="font-label text-xs text-ritual-gray-text hover:text-ritual-bone hover:underline underline-offset-4">
                    Cancelar y salir
                </button>
            </form>
        </div>
    )
}
