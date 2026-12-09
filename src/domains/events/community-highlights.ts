import { createClient } from '@/src/core/lib/supabase/server'

export const MIN_COMMUNITY_THRESHOLD = 3

export interface CommunityTopEvent {
  id: string
  name: string | null
  date: string
  venue_name: string | null
  attendee_count: number
}

export interface CommunityTopArtist {
  id: string
  name: string
  follower_count: number
}

export interface CommunityHighlights {
  most_attended_event: CommunityTopEvent | null
  most_followed_artists: CommunityTopArtist[]
  shows_this_week: number
}

/**
 * Enforces the anonymity threshold on raw aggregate payloads so no individual
 * user can be inferred even if an upstream query returns a low-count row.
 */
export function filterCommunityHighlights(
  raw: Partial<CommunityHighlights> | null | undefined,
  minThreshold: number = MIN_COMMUNITY_THRESHOLD
): CommunityHighlights {
  const effectiveMin = Math.max(minThreshold, MIN_COMMUNITY_THRESHOLD)

  const rawEvent = raw?.most_attended_event
  const mostAttendedEvent =
    rawEvent && typeof rawEvent.attendee_count === 'number' && rawEvent.attendee_count >= effectiveMin
      ? rawEvent
      : null

  const rawArtists = Array.isArray(raw?.most_followed_artists) ? raw.most_followed_artists : []
  const mostFollowedArtists = rawArtists.filter(
    (artist) => typeof artist.follower_count === 'number' && artist.follower_count >= effectiveMin
  )

  const showsThisWeek =
    typeof raw?.shows_this_week === 'number' && raw.shows_this_week > 0 ? raw.shows_this_week : 0

  return {
    most_attended_event: mostAttendedEvent,
    most_followed_artists: mostFollowedArtists,
    shows_this_week: showsThisWeek,
  }
}

export async function getGuestCommunityHighlights(): Promise<CommunityHighlights | null> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('get_guest_community_highlights', {
      min_count: MIN_COMMUNITY_THRESHOLD,
    })
    if (error || !data) return null
    return filterCommunityHighlights(data as Partial<CommunityHighlights>, MIN_COMMUNITY_THRESHOLD)
  } catch {
    return null
  }
}
