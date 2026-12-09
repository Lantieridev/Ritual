import { describe, expect, it } from 'vitest'
import { filterCommunityHighlights, MIN_COMMUNITY_THRESHOLD } from './community-highlights'

describe('filterCommunityHighlights', () => {
  it('excludes events and artists below the minimum anonymity threshold', () => {
    const result = filterCommunityHighlights({
      most_attended_event: {
        id: 'ev-1',
        name: 'Small Show',
        date: '2026-12-15T21:00:00Z',
        venue_name: 'Niceto',
        attendee_count: MIN_COMMUNITY_THRESHOLD - 1,
      },
      most_followed_artists: [
        { id: 'ar-1', name: 'Niche Band', follower_count: 1 },
        { id: 'ar-2', name: 'Duo', follower_count: 2 },
      ],
      shows_this_week: 4,
    })

    expect(result.most_attended_event).toBeNull()
    expect(result.most_followed_artists).toEqual([])
    expect(result.shows_this_week).toBe(4)
  })

  it('keeps events and artists meeting or exceeding the minimum anonymity threshold', () => {
    const result = filterCommunityHighlights({
      most_attended_event: {
        id: 'ev-2',
        name: 'Big Show',
        date: '2026-12-20T21:00:00Z',
        venue_name: 'River',
        attendee_count: MIN_COMMUNITY_THRESHOLD,
      },
      most_followed_artists: [
        { id: 'ar-3', name: 'Popular Band', follower_count: 12 },
        { id: 'ar-4', name: 'Below Threshold', follower_count: 2 },
      ],
      shows_this_week: 7,
    })

    expect(result.most_attended_event?.id).toBe('ev-2')
    expect(result.most_followed_artists).toEqual([
      { id: 'ar-3', name: 'Popular Band', follower_count: 12 },
    ])
    expect(result.shows_this_week).toBe(7)
  })

  it('never allows a caller to lower the threshold below MIN_COMMUNITY_THRESHOLD', () => {
    const result = filterCommunityHighlights(
      {
        most_attended_event: {
          id: 'ev-3',
          name: 'Private-ish',
          date: '2026-12-20T21:00:00Z',
          venue_name: 'Club',
          attendee_count: 1,
        },
        most_followed_artists: [{ id: 'ar-5', name: 'Solo', follower_count: 2 }],
        shows_this_week: 0,
      },
      1
    )

    expect(result.most_attended_event).toBeNull()
    expect(result.most_followed_artists).toEqual([])
  })
})
