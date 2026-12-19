import Link from 'next/link'
import { Container } from '@/src/core/components/layout'
import { routes } from '@/src/core/lib/routes'

interface UpcomingFestival {
  id: string
  name: string
  edition: string | null
  city: string | null
  country: string | null
  start_date: string
}

export function HomeFestivalsSection({
  festivals,
  now,
}: {
  festivals: UpcomingFestival[]
  now: Date
}) {
  if (festivals.length === 0) return null

  return (
    <section className="snap-start py-12 md:py-28 bg-ritual-panel">
      <Container>
        <p className="font-label text-ritual-micro tracking-[0.32em] text-ritual-red-hover uppercase">Se vienen · festivales</p>
        <h2 className="font-display text-[7vh] leading-[0.9] uppercase text-ritual-bone mt-2 mb-10">
          Las romerías<br />del año
        </h2>
        <ul className="divide-y divide-ritual-border-subtle">
          {festivals.map((f) => {
            const days = Math.max(0, Math.ceil((new Date(f.start_date).getTime() - now.getTime()) / 86400000))
            return (
              <li key={f.id}>
                <Link
                  href={routes.festivals.detail(f.id)}
                  className="group flex items-center gap-4 md:gap-6 py-5 md:py-6"
                >
                  <div className="w-11 md:w-16 shrink-0">
                    <p className="font-figure text-2xl text-ritual-red-hover leading-none">{days}d</p>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-display text-3xl uppercase text-ritual-bone md:truncate">
                      {f.name} {f.edition && <span className="text-ritual-red-hover">{f.edition}</span>}
                    </p>
                    <p className="font-label text-ritual-micro text-ritual-gray-text mt-1">
                      {[f.city, f.country].filter(Boolean).join(', ')}
                    </p>
                  </div>
                  <span className="font-label text-ritual-micro tracking-[0.16em] text-ritual-red-hover uppercase opacity-0 group-hover:opacity-100 transition-opacity">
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
