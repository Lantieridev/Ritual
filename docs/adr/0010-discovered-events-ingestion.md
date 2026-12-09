# 10. Discovered events: a staging table fed by an external scraper

Date: 2026-12-09
Status: Proposed

## Context

Issue #268 asks Ritual to learn about upcoming shows in Argentina from ticketing pages, venue agendas and artists' official sites. The owner runs a small server at home (the "Moto") that already reads such pages politely. It will scrape; Ritual must store what it finds without letting a scraper (or a leaked key) damage the catalogue.

## Decision

**Where to write: a new table, `public.discovered_events`, not `public.events`.** `events.status` only knows `unverified | verified`, and an unverified event is a first-class public row that users can attend, edit and attach memories to. Scraped rows are guesses: they need provenance (`source`, `source_url`), a dedupe key, a link to a matching catalogue event and a `pending | matched | approved | rejected` life cycle. Keeping them apart means ingestion can never overwrite or pollute a verified event; the worst a bad scraper can do is add pending rows a moderator rejects.

**How to write: one SECURITY DEFINER RPC, `ingest_discovered_events(secret, events)`.** The table has no insert/update/delete grant or policy for any API role. The RPC:

- requires a dedicated secret; only its SHA-256 lives in `discovery_ingest_keys` (RLS on, no grants), revocable by setting `revoked_at`. The secret is a random 256-bit value, so a fast hash is enough and no salt is needed;
- caps a call at 200 items and validates every item (lengths, http(s) URLs, date between yesterday and +2 years); invalid items are counted, not stored;
- normalises names in SQL (`discovery_key`: lowercase, no accents or punctuation), so the client cannot bypass dedupe;
- dedupes by `source_url` and by `(artist_key, venue_key, event_day)` (day in `America/Argentina/Buenos_Aires`); a repeat only refreshes `last_seen_at`;
- matches the artist against the catalogue by normalised name; an unknown artist is not created: the scraped name stays on the staging row with a null `artist_id`, and approval creates it as `unverified` (`artists_created` in the response is always 0);
- when a catalogue event with that artist on that day (and compatible venue) already exists, the row is stored as `matched` and the event is not touched.

**Showing them.** Anonymous and signed-in users may `select` rows still `pending` ("por confirmar"); moderators see all. `review_discovered_event(id, approve)` is moderator-only: approving creates the venue/event/lineup as verified and marks the row `approved`.

**Not decided here.** The UI that lists "por confirmar" shows and the moderation screen; this change is database-only and additive (expand step of `docs/migrations.md`).

## Scraper side (vault-auto, "Moto")

Only sources allowed by `robots.txt` and their terms, read through the existing Guard (honest User-Agent, per-host gap, daily cap, robots.txt cache). No proxies, login or evasion. One pass a day at a random time, inside the same budget logic as the price pass. The secret sits only in `~/.config/moto/ritual.json` (mode 600), created by the owner; without that file the pass does nothing.

## Update: Ritual no longer reads sources itself

Ritual's former server-side adapters, their daily cron and their cache reader were removed. The scraper side is the only reader of external sources; Ritual works from `events` and `discovered_events`. The upcoming-shows search lists matching `events` from the database, so a discovered show appears there once a moderator approves it. The old cache table is left in place, unused.

## Consequences

- Ritual gains two tables and two functions; production application stays a manual, owner-approved step.
- A leaked secret allows only inserting pending rows, rate-bounded by the 200-item cap per call; it is revoked with one `update`.
- At volume, moderators can filter by new or existing artist, sort by date or number of sources, and approve in one confirmed action every show with 2+ sources and a verified artist (`approve_confirmed_discovered_events`, audited per show).
