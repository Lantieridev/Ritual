export type LineupArtistBadge = 'seen' | 'wishlist'

export interface LineupBadgeInput {
    artistId: string
    seenArtistIds: ReadonlySet<string>
    wishlistArtistIds: ReadonlySet<string>
    isSignedIn: boolean
}

/**
 * Resolves the badge for a festival lineup artist for the current viewer.
 * Seen takes precedence over wishlist; signed-out viewers receive no badge.
 */
export function getLineupArtistBadge({
    artistId,
    seenArtistIds,
    wishlistArtistIds,
    isSignedIn,
}: LineupBadgeInput): LineupArtistBadge | null {
    if (!isSignedIn) return null
    if (seenArtistIds.has(artistId)) return 'seen'
    if (wishlistArtistIds.has(artistId)) return 'wishlist'
    return null
}
