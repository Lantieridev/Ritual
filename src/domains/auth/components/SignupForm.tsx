'use client'

import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import Link from 'next/link'
import { signup } from '@/src/core/auth/actions'
import { GenrePicker } from '@/src/domains/taste/components/GenrePicker'
import { MAX_GENRES } from '@/src/domains/taste/parseSignupTaste'
import type { GenreOption } from '@/src/domains/taste/data'

function SubmitButton() {
    const { pending } = useFormStatus()
    return (
        <button
            type="submit"
            disabled={pending}
            className="w-full bg-ritual-red px-4 py-3 font-figure text-xl tracking-wide text-ritual-bone transition-colors hover:bg-ritual-red-hover disabled:opacity-50"
        >
            {pending ? 'Emitiendo…' : 'Emitir mi talonario'}
        </button>
    )
}

export interface SignupFormProps {
    /** Vocabulario canónico de géneros (query `genres`), para el picker — vacío si el catálogo no resolvió. */
    genres?: readonly GenreOption[]
}

export function SignupForm({ genres = [] }: SignupFormProps) {
    const [state, action] = useActionState(signup, null)

    if (state?.success) {
        return (
            <div className="border border-ritual-border bg-ritual-surface p-6 text-center">
                <h3 className="font-display text-2xl uppercase text-ritual-bone mb-2">Talonario emitido</h3>
                <p className="font-body text-sm text-ritual-gray-text mb-4">
                    Te enviamos un email de confirmación (si aplica) o ya podés ingresar.
                </p>
                <Link
                    href="/login"
                    className="inline-block bg-ritual-red px-5 py-2.5 font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-bone hover:bg-ritual-red-hover"
                >
                    Ir a Ingresar
                </Link>
            </div>
        )
    }

    return (
        <form action={action} className="space-y-5">
            <div className="space-y-1.5">
                <label className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text" htmlFor="email">
                    Email
                </label>
                <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    className="w-full border-0 border-b border-ritual-border bg-transparent px-0 py-2 font-figure text-xl text-ritual-bone placeholder-ritual-gray-mid focus:border-ritual-red focus:outline-none"
                    placeholder="tu@email.com"
                />
            </div>

            <div className="space-y-1.5">
                <label className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text" htmlFor="password">
                    Contraseña
                </label>
                <input
                    id="password"
                    name="password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    className="w-full border-0 border-b border-ritual-border bg-transparent px-0 py-2 font-figure text-xl text-ritual-bone placeholder-ritual-gray-mid focus:border-ritual-red focus:outline-none"
                    placeholder="Mínimo 6 caracteres"
                />
            </div>

            <div className="space-y-1.5">
                <label className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text" htmlFor="location">
                    Ubicación <span className="normal-case text-ritual-gray-mid">(opcional)</span>
                </label>
                <input
                    id="location"
                    name="location"
                    type="text"
                    autoComplete="address-level2"
                    className="w-full border-0 border-b border-ritual-border bg-transparent px-0 py-2 font-figure text-xl text-ritual-bone placeholder-ritual-gray-mid focus:border-ritual-red focus:outline-none"
                    placeholder="Ej. Buenos Aires, Argentina"
                />
                <p className="font-body text-xs text-ritual-gray-text">
                    Para mostrarte shows y buscar cerca tuyo. Se puede cargar después.
                </p>
            </div>

            {genres.length > 0 && (
                <div className="space-y-1.5">
                    <p id="signup-genres-heading" className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text">
                        Géneros favoritos <span className="normal-case text-ritual-gray-mid">(opcional)</span>
                    </p>
                    <GenrePicker genres={genres} labelledBy="signup-genres-heading" />
                    <p className="font-body text-xs text-ritual-gray-text">
                        Elegí hasta {MAX_GENRES}. Se puede cambiar después.
                    </p>
                </div>
            )}

            <div className="space-y-1.5">
                <label className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text" htmlFor="birthYear">
                    Año de nacimiento <span className="normal-case text-ritual-gray-mid">(opcional)</span>
                </label>
                <input
                    id="birthYear"
                    name="birthYear"
                    type="number"
                    inputMode="numeric"
                    autoComplete="bday-year"
                    className="w-full border-0 border-b border-ritual-border bg-transparent px-0 py-2 font-figure text-xl text-ritual-bone placeholder-ritual-gray-mid focus:border-ritual-red focus:outline-none"
                    placeholder="Ej. 1995"
                />
            </div>

            {state?.error && (
                <p role="alert" className="font-body text-sm text-ritual-red-hover bg-ritual-red/10 border border-ritual-red/20 p-3">
                    {state.error}
                </p>
            )}

            <SubmitButton />

            <div className="text-center font-label text-xs text-ritual-gray-text pt-4">
                ¿Ya tenés talonario?{' '}
                <Link href="/login" className="text-ritual-red-hover hover:underline underline-offset-4">
                    Ingresá
                </Link>
            </div>
        </form>
    )
}
