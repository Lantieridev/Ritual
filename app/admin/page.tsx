import Link from 'next/link'
import { requireModeratorPage } from '@/src/core/auth/moderator-guard'
import { routes } from '@/src/core/lib/routes'
import { getClient } from '@/src/graphql/client'

const GET_MODERATION_COUNTS = `
  query getModerationCounts {
    unverifiedArtists { id }
    unverifiedVenues { id }
    unverifiedEvents { id }
  }
`

export default async function AdminIndex() {
  await requireModeratorPage()

  const result = await getClient().query(GET_MODERATION_COUNTS, {}).toPromise()
  const artistsCount = result.data?.unverifiedArtists?.length ?? 0
  const venuesCount = result.data?.unverifiedVenues?.length ?? 0
  const eventsCount = result.data?.unverifiedEvents?.length ?? 0

  const queues = [
    { label: 'Artistas', count: artistsCount, href: routes.admin.moderation.artists },
    { label: 'Sedes', count: venuesCount, href: routes.admin.moderation.venues },
    { label: 'Eventos', count: eventsCount, href: routes.admin.moderation.events },
  ]

  return (
    <div className="p-6 md:p-10 max-w-5xl">
      <div className="mb-10">
        <p className="font-label text-ritual-micro tracking-[0.32em] text-ritual-red-hover uppercase">
          Moderación
        </p>
        <h1 className="font-display text-5xl uppercase text-ritual-bone mt-2">
          Sala de Máquinas
        </h1>
        <p className="font-body text-sm text-ritual-gray-text mt-2">
          Cola de aprobación del catálogo pendiente por tipo de contenido.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        {queues.map((q) => (
          <Link
            key={q.href}
            href={q.href}
            className="border border-ritual-border bg-ritual-panel p-6 hover:border-ritual-red transition-colors flex flex-col justify-between"
          >
            <span className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text">
              {q.label}
            </span>
            <span className="font-display text-5xl text-ritual-bone mt-4">{q.count}</span>
            <span className="font-label text-ritual-micro tracking-[0.12em] uppercase text-ritual-red-hover mt-4">
              Revisar cola →
            </span>
          </Link>
        ))}
      </div>
    </div>
  )
}
