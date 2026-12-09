# Spotify Concert History Heuristic (#16)

This feature suggests past shows a user may have attended based on their Spotify/artist signals (`src/domains/events/spotify-heuristic.ts`), gated behind a feature flag so it stays disabled until user-level Spotify OAuth is configured.

## What the owner must enable

1. **Spotify Developer Dashboard**:
   - Configure a Redirect URI for the app.
   - Request user OAuth scopes: `user-top-read` and `user-follow-read`.
2. **Environment variables**:
   - `SPOTIFY_CLIENT_ID`
   - `SPOTIFY_CLIENT_SECRET`
   - `NEXT_PUBLIC_SPOTIFY_HISTORY_HEURISTIC=true`
