import type { Metadata } from 'next'
import { PageShell } from '@/src/core/components/layout/PageShell'
import { routes } from '@/src/core/lib/routes'
import { DEMO_PHOTOS } from '@/src/domains/demo/photos'

export const metadata: Metadata = {
  title: 'Créditos de fotos | RITUAL',
  robots: { index: false },
}

export default function CreditsPage() {
  return (
    <PageShell
      backHref={routes.home}
      title="Créditos de fotos"
      description="Fotos del modo demo. Se muestran recortadas y en blanco y negro; los shows de muestra no son reales."
    >
      <ul className="space-y-5">
        {Object.entries(DEMO_PHOTOS).map(([key, photo]) => (
          <li key={key} className="border-b border-ritual-border-subtle pb-4">
            <h2 className="font-dense font-extrabold text-base text-ritual-bone">{photo.subject}</h2>
            <ul className="mt-1 space-y-1">
              {photo.sources.map((source) => (
                <li key={source.src} className="font-body text-sm text-ritual-gray-text">
                  {source.author} · {source.license} ·{' '}
                  <a href={source.page} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-ritual-bone">
                    Ver original
                  </a>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </PageShell>
  )
}
