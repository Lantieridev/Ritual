import Link from 'next/link'
import { routes } from '@/src/core/lib/routes'
import type { OnThisDayItem } from '@/src/domains/events/on-this-day'

function agoLabel(yearsAgo: number): string {
  return yearsAgo === 1 ? 'Hace 1 año' : `Hace ${yearsAgo} años`
}

/** Home strip: shows the user attended on this same day in earlier years. */
export function OnThisDayStrip({ items }: { items: OnThisDayItem[] }) {
  if (items.length === 0) return null
  return (
    <section
      aria-label="Un día como hoy"
      className="px-5 md:px-10 py-5 bg-ritual-bg border-t border-dashed border-ritual-border-subtle"
    >
      <p className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-3">
        Un día como hoy
      </p>
      <ul className="space-y-2">
        {items.map(({ event, yearsAgo }) => {
          const title = event.name || event.lineups?.[0]?.artists?.name || 'Recital'
          return (
            <li key={event.id} className="flex items-baseline gap-3">
              <span className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-red-hover">
                {agoLabel(yearsAgo)}
              </span>
              <Link
                href={routes.events.detail(event.id)}
                className="font-subtitle font-black uppercase text-ritual-bone hover:text-ritual-red-hover transition-colors"
              >
                {title}
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
