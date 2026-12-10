interface HeroDraftTicketProps {
  headliner: string
  venue: string
  dateLabel: string
}

/**
 * Pure CSS/HTML outline placeholder shown in the hero ticket column when the
 * user is going to a show but has not marked `has_ticket` yet.
 */
export function HeroDraftTicket({ headliner, venue, dateLabel }: HeroDraftTicketProps) {
  return (
    <div
      data-testid="hero-draft-ticket"
      className="pointer-events-auto flex h-full w-full flex-col justify-between border-2 border-dashed border-ritual-border-2 bg-ritual-ink/40 p-6 backdrop-blur-sm"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="font-label text-ritual-micro tracking-[0.22em] text-ritual-gray-mid-2 uppercase">
          Sin entrada aún
        </span>
        <span className="h-2 w-2 rounded-full border border-ritual-border-2" aria-hidden="true" />
      </div>

      <div className="my-auto py-6">
        <p className="font-display text-4xl leading-[0.95] tracking-[-0.02em] text-ritual-bone/80 uppercase">
          {headliner}
        </p>
        {venue && (
          <p className="mt-2 font-subtitle text-lg font-black text-ritual-gray-light-3/75 uppercase">
            {venue}
          </p>
        )}
      </div>

      <div className="border-t border-dashed border-ritual-border-2 pt-4">
        <p className="font-label text-ritual-micro tracking-[0.16em] text-ritual-gray-text uppercase">
          {dateLabel}
        </p>
      </div>
    </div>
  )
}
