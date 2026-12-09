import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getCurrentUserId } from '@/src/core/auth/session'
import { routes } from '@/src/core/lib/routes'

export const metadata: Metadata = {
    title: 'Vos',
    robots: { index: false },
}

const GUEST_LINKS = [
    { href: routes.stats, label: 'Números', hint: 'Tu perfil musical en cifras' },
    { href: routes.wrapped, label: 'Wrapped', hint: 'El año en historias' },
] as const

/**
 * "Vos" para quien no tiene cuenta: el perfil real exige sesión, así que en
 * mobile la pestaña lleva acá, a lo que sí se puede ver en la demo.
 */
export default async function GuestMenuPage() {
    if ((await getCurrentUserId()) !== null) redirect(routes.profile)

    return (
        <main className="min-h-screen bg-ritual-bg text-ritual-bone">
            <div className="mx-auto max-w-md px-6 py-16 space-y-8">
                <div>
                    <p className="font-label text-ritual-micro tracking-[0.3em] uppercase text-ritual-red-hover mb-2">Modo demo</p>
                    <h1 className="font-display text-5xl uppercase leading-[0.9]">Vos</h1>
                </div>
                <ul className="divide-y divide-ritual-border-subtle border-y border-ritual-border-subtle">
                    {GUEST_LINKS.map((link) => (
                        <li key={link.href}>
                            <Link href={link.href} className="flex items-center justify-between gap-4 py-5">
                                <span>
                                    <span className="block font-display text-2xl uppercase">{link.label}</span>
                                    <span className="block font-label text-ritual-micro tracking-[0.1em] uppercase text-ritual-gray-text">{link.hint}</span>
                                </span>
                                <span aria-hidden="true" className="text-ritual-gray-text">→</span>
                            </Link>
                        </li>
                    ))}
                </ul>
                <div className="space-y-3">
                    <Link href={routes.signup} className="block bg-ritual-red px-6 py-4 text-center font-label text-xs tracking-[0.14em] uppercase text-ritual-bone">
                        Crear mi cuenta
                    </Link>
                    <Link href={routes.login} className="block border border-ritual-border px-6 py-4 text-center font-label text-xs tracking-[0.14em] uppercase text-ritual-gray-text">
                        Ya tengo cuenta
                    </Link>
                </div>
            </div>
        </main>
    )
}
