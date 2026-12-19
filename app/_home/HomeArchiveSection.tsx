import Link from 'next/link'
import { Container } from '@/src/core/components/layout'
import { StarRating } from '@/src/core/components/ui'
import { routes } from '@/src/core/lib/routes'
import type { EventWithAttendance } from '@/src/domains/events/service'

export function HomeArchiveSection({
  byYear,
  years,
  archiveCount,
  userId,
}: {
  byYear: Record<number, EventWithAttendance[]>
  years: number[]
  archiveCount: number
  userId: string | null
}) {
  return (
    <section className="pt-12 pb-10 md:py-20 bg-ritual-bg">
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <p className="font-label text-ritual-micro tracking-[0.32em] text-ritual-red-hover uppercase">Tu archivo</p>
            <h2 className="font-display text-5xl uppercase text-ritual-bone mt-2">
              {archiveCount} talones
            </h2>
          </div>
          <p className="font-body italic text-ritual-gray-text max-w-xs text-right">
            Acá el scroll se suelta: la ceremonia terminó, ahora es catálogo.
          </p>
        </div>

        <div className="space-y-10">
          {years.map((year) => (
            <div key={year}>
              <p className="font-label text-ritual-micro tracking-[0.14em] text-ritual-gray-text uppercase mb-3">{year}</p>
              <ul className="divide-y divide-ritual-border-subtle">
                {byYear[year].map((ev) => {
                  const artists = ev.lineups?.map((l) => l.artists.name) ?? []
                  const rating = ev.attendance?.[0]?.rating
                  return (
                    <li key={ev.id}>
                      <Link href={routes.events.detail(ev.id)} className="group flex items-center gap-4 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="font-dense font-extrabold text-ritual-bone line-clamp-2 md:truncate">
                            {ev.name || artists[0] || 'Recital'}
                          </p>
                          <p className="font-label text-ritual-micro text-ritual-gray-text mt-0.5 truncate">
                            {ev.venues?.name}
                          </p>
                        </div>
                        {rating && <StarRating value={rating} size="xs" />}
                        <span className="font-label text-ritual-micro tracking-[0.16em] text-ritual-red-hover uppercase opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                          Ver →
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10">
          {userId !== null ? (
            <Link
              href={routes.events.new}
              className="font-label text-ritual-micro tracking-[0.16em] text-ritual-gray-text uppercase border border-ritual-border px-6 py-3 inline-block"
            >
              + Cargar a mano
            </Link>
          ) : (
            <Link
              href={routes.signup}
              className="font-label text-ritual-micro tracking-[0.16em] text-ritual-bone uppercase bg-ritual-red px-6 py-3 inline-block"
            >
              Crear mi archivo
            </Link>
          )}
        </div>
      </Container>
    </section>
  )
}
