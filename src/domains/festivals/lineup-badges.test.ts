import { describe, expect, it } from 'vitest'
import { getLineupArtistBadge } from './lineup-badges'

describe('getLineupArtistBadge', () => {
    const seen = new Set(['artist-1', 'artist-3'])
    const wishlist = new Set(['artist-2', 'artist-3'])

    it('returns null when user is signed out even if sets are non-empty', () => {
        expect(
            getLineupArtistBadge({
                artistId: 'artist-1',
                seenArtistIds: seen,
                wishlistArtistIds: wishlist,
                isSignedIn: false,
            })
        ).toBeNull()
    })

    it('returns "seen" when signed-in user has seen the artist', () => {
        expect(
            getLineupArtistBadge({
                artistId: 'artist-1',
                seenArtistIds: seen,
                wishlistArtistIds: wishlist,
                isSignedIn: true,
            })
        ).toBe('seen')
    })

    it('returns "wishlist" when signed-in user has the artist on their wishlist', () => {
        expect(
            getLineupArtistBadge({
                artistId: 'artist-2',
                seenArtistIds: seen,
                wishlistArtistIds: wishlist,
                isSignedIn: true,
            })
        ).toBe('wishlist')
    })

    it('prioritizes "seen" over "wishlist" when artist is in both', () => {
        expect(
            getLineupArtistBadge({
                artistId: 'artist-3',
                seenArtistIds: seen,
                wishlistArtistIds: wishlist,
                isSignedIn: true,
            })
        ).toBe('seen')
    })

    it('returns null when signed-in user has neither seen nor wishlisted the artist', () => {
        expect(
            getLineupArtistBadge({
                artistId: 'artist-4',
                seenArtistIds: seen,
                wishlistArtistIds: wishlist,
                isSignedIn: true,
            })
        ).toBeNull()
    })
})
