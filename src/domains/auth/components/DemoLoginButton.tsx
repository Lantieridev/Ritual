'use client'

import { useFormStatus } from 'react-dom'
import { loginAsDemo } from '@/src/core/auth/actions'
import { trackEvent } from '@/src/core/analytics'

function Button({ variant }: { variant: 'panel' | 'bar' }) {
    const { pending } = useFormStatus()
    const styles =
        variant === 'panel'
            ? 'w-full border border-ritual-border px-4 py-3 font-figure text-lg tracking-wide text-ritual-bone transition-colors hover:border-ritual-red disabled:opacity-50'
            : 'inline-flex min-h-[24px] items-center shrink-0 bg-ritual-white px-2.5 md:px-3 py-1 font-label text-ritual-micro tracking-[0.1em] md:tracking-[0.14em] uppercase whitespace-nowrap text-ritual-red disabled:opacity-60'
    return (
        <button
            type="submit"
            disabled={pending}
            onClick={() => trackEvent('demo_login_clicked', { variant })}
            className={styles}
        >
            {pending ? 'Entrando…' : 'Entrar como demo'}
        </button>
    )
}

/**
 * One click into the seeded demo account. The server action signs in with
 * credentials read from the server environment; nothing sensitive is rendered.
 */
export function DemoLoginButton({ variant = 'panel' }: { variant?: 'panel' | 'bar' }) {
    return (
        <form action={loginAsDemo} className={variant === 'panel' ? 'w-full' : 'shrink-0'}>
            <Button variant={variant} />
        </form>
    )
}
