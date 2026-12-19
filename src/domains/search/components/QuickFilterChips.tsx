import Link from 'next/link'
import { carteleraChipHref, type EventDateWindow } from '@/src/domains/search/dateWindow'

export interface QuickFilterChipsProps {
  activeWindow: EventDateWindow
  artist?: string
  activeCity?: string
  profileCity?: string
  labels: {
    upcoming: string
    thisMonth: string
    past: string
    city: string
  }
}

function chipClass(isActive: boolean) {
  return isActive
    ? 'bg-ritual-red text-ritual-white border border-ritual-red'
    : 'bg-transparent text-ritual-gray-text border border-ritual-border-subtle hover:text-ritual-bone'
}

export function QuickFilterChips({
  activeWindow,
  artist,
  activeCity,
  profileCity,
  labels,
}: QuickFilterChipsProps) {
  const windowChips: Array<{ key: EventDateWindow; label: string }> = [
    { key: 'upcoming', label: labels.upcoming },
    { key: 'month', label: labels.thisMonth },
    { key: 'past', label: labels.past },
  ]

  const cityValue = activeCity?.trim() || profileCity?.trim()
  const isCityActive = Boolean(activeCity?.trim())
  const current = { artist, location: activeCity, window: activeWindow }

  return (
    <ul role="list" className="flex flex-wrap gap-2 mb-6">
      {windowChips.map(({ key, label }) => {
        const isActive = key === activeWindow
        return (
          <li key={key} className="flex-none">
            <Link
              href={carteleraChipHref(current, { window: key })}
              aria-current={isActive ? 'true' : undefined}
              className={`flex min-h-[44px] items-center px-[14px] font-label text-ritual-micro tracking-[0.1em] uppercase transition-colors ${chipClass(isActive)}`}
            >
              {label}
            </Link>
          </li>
        )
      })}
      {cityValue && (
        <li className="flex-none">
          <Link
            href={carteleraChipHref(current, { location: isCityActive ? undefined : cityValue })}
            aria-current={isCityActive ? 'true' : undefined}
            className={`flex min-h-[44px] items-center px-[14px] font-label text-ritual-micro tracking-[0.1em] uppercase transition-colors ${chipClass(isCityActive)}`}
          >
            {labels.city.replace('{city}', cityValue)}
          </Link>
        </li>
      )}
    </ul>
  )
}
