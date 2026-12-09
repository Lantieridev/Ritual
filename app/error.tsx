'use client'

import { useEffect } from 'react'
import * as Sentry from '@sentry/nextjs'
import { Button } from '@/src/core/components/ui'
import { routes } from '@/src/core/lib/routes'
import Link from 'next/link'

interface ErrorProps {
  error: Error & { digest?: string }
  reset: () => void
}

/**
 * Error boundary global: captura errores en la app y muestra mensaje + opción de reintentar.
 */
export default function Error({ error, reset }: ErrorProps) {
  useEffect(() => {
    console.error('App error:', error)
    Sentry.captureException(error)
  }, [error])

  return (
    <main className="min-h-screen bg-ritual-bg text-ritual-bone p-6 md:p-8 flex flex-col items-center justify-center gap-6">
      <p className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-red-hover">Se cortó la luz</p>
      <h1 className="font-display text-4xl uppercase text-ritual-bone text-center">Algo salió mal</h1>
      <p className="font-body text-sm text-ritual-gray-text text-center max-w-md">
        Ocurrió un error inesperado. Intentá de nuevo en unos momentos.
      </p>
      {error.digest ? (
        <p className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text">
          Código de referencia: {error.digest}
        </p>
      ) : null}
      <div className="flex gap-3">
        <Button type="button" variant="primary" className="px-4 py-2" onClick={reset}>
          Reintentar
        </Button>
        <Link
          href={routes.home}
          className="inline-flex items-center justify-center font-label text-ritual-micro tracking-[0.14em] uppercase transition-colors focus:outline-none focus:ring-2 focus:ring-ritual-red/40 border border-ritual-border text-ritual-bone hover:border-ritual-border-2 hover:bg-ritual-surface px-4 py-2"
        >
          Volver al inicio
        </Link>
      </div>
    </main>
  )
}
