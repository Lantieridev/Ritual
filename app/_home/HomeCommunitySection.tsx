import Link from 'next/link'
import { Container } from '@/src/core/components/layout'
import { routes } from '@/src/core/lib/routes'
import type { EventWithAttendance } from '@/src/domains/events/service'
import type { GuestCommunityHighlights } from '@/src/domains/events/community-highlights'

export function HomeGuestCatalogSection({ catalogUpcoming }: { catalogUpcoming: EventWithAttendance[] }) {
  if (catalogUpcoming.length === 0) return null

  return (
    <section className="snap-start py-12 md:py-20 bg-ritual-bg">
      <Container>
        <p className="font-label text-ritual-micro tracking-[0.32em] text-ritual-red-hover uppercase">Próximos shows</p>
        <h2 className="font-display text-5xl uppercase text-ritual-bone mt-2 mb-8">
          Lo que se viene
        </h2>
        <ul className="divide-y divide-ritual-border-subtle">
          {catalogUpcoming.slice(0, 6).map((ev) => {
            const headliner = ev.lineups?.[0]?.artists.name ?? ev.name ?? 'Recital'
            const venue = [ev.venues?.name, ev.venues?.city].filter(Boolean).join(' · ')
            return (
              <li key={ev.id}>
                <Link href={routes.events.detail(ev.id)} className="group flex items-center gap-4 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-dense font-extrabold text-ritual-bone line-clamp-2 md:truncate">
                      {headliner}
                    </p>
                    <p className="font-label text-ritual-micro text-ritual-gray-text mt-0.5 truncate">
                      {[ev.date.slice(0, 10), venue].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <span className="font-label text-ritual-micro tracking-[0.16em] text-ritual-red-hover uppercase opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                    Ver →
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </Container>
    </section>
  )
}

export function HomeCommunitySection({
  communityHighlights,
}: {
  communityHighlights: GuestCommunityHighlights | null
}) {
  if (
    !communityHighlights ||
    (!communityHighlights.most_attended_event &&
      communityHighlights.most_followed_artists.length === 0 &&
      communityHighlights.shows_this_week <= 0)
  ) {
    return null
  }

  return (
    <section className="snap-start py-12 md:py-20 bg-ritual-panel">
      <Container>
        <p className="font-label text-ritual-micro tracking-[0.32em] text-ritual-red-hover uppercase">Comunidad Ritual</p>
        <h2 className="font-display text-4xl md:text-5xl uppercase text-ritual-bone mt-2 mb-8">
          En la escena
        </h2>
        <div className="grid gap-6 md:grid-cols-3">
          {communityHighlights.shows_this_week > 0 && (
            <div className="border border-ritual-border-subtle p-5">
              <p className="font-label text-ritual-micro tracking-[0.16em] text-ritual-gray-text uppercase">Esta semana</p>
              <p className="font-figure text-4xl text-ritual-bone mt-2">{communityHighlights.shows_this_week}</p>
              <p className="font-body text-sm text-ritual-gray-text mt-1">shows próximos en agenda</p>
            </div>
          )}
          {communityHighlights.most_attended_event && (
            <Link
              href={routes.events.detail(communityHighlights.most_attended_event.id)}
              className="border border-ritual-border-subtle p-5 hover:border-ritual-red transition-colors block"
            >
              <p className="font-label text-ritual-micro tracking-[0.16em] text-ritual-gray-text uppercase">Más concurrido del mes</p>
              <p className="font-display text-2xl uppercase text-ritual-bone mt-2 truncate">
                {communityHighlights.most_attended_event.name || 'Recital'}
              </p>
              <p className="font-body text-sm text-ritual-gray-text mt-1">
                {communityHighlights.most_attended_event.attendee_count} asistentes
              </p>
            </Link>
          )}
          {communityHighlights.most_followed_artists.length > 0 && (
            <div className="border border-ritual-border-subtle p-5">
              <p className="font-label text-ritual-micro tracking-[0.16em] text-ritual-gray-text uppercase">Artistas más seguidos</p>
              <ul className="mt-2 space-y-1.5">
                {communityHighlights.most_followed_artists.map((artist) => (
                  <li key={artist.id} className="flex items-center justify-between text-sm">
                    <span className="text-ritual-bone font-dense truncate">{artist.name}</span>
                    <span className="text-ritual-gray-text font-label text-ritual-micro shrink-0 ml-2">
                      {artist.follower_count}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Container>
    </section>
  )
}
