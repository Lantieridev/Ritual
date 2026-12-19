import type { GraphQLArtist } from '@/src/core/types'
import type { EventWithAttendance } from '@/src/domains/events/service'
import { getHomeSuggestions } from '@/src/domains/recommendations/service'
import { formatReason } from '@/src/domains/recommendations/reasons'
import { SuggestionsStrip } from '@/src/domains/recommendations/components/SuggestionsStrip'

export async function SuggestionsSection({
  userId,
  wishlistArtists,
  allEvents,
  city,
  now,
}: {
  userId: string | null
  wishlistArtists: Array<Pick<GraphQLArtist, 'id' | 'name'>>
  allEvents: EventWithAttendance[]
  city: string | null
  now: Date
}) {
  const { heading, candidates } = await getHomeSuggestions(userId, wishlistArtists, allEvents, now)
  if (candidates.length === 0) return null

  return (
    <SuggestionsStrip
      heading={{ ...heading, city }}
      candidates={candidates.map((candidate) => ({
        key: candidate.key,
        href: candidate.href,
        headliner: candidate.headliner,
        venueName: candidate.venueName,
        startsAt: candidate.startsAt,
        reason: formatReason(candidate.reason, candidate.distanceKm),
        image: candidate.image,
      }))}
    />
  )
}
