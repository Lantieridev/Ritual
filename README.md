<p align="center">
  <img src="docs/images/cover.png" alt="Ritual: a concert ticket reading La procesión va por dentro" width="100%">
</p>

<h1 align="center">Ritual</h1>

<p align="center">
  <strong>A live-music diary, itinerary and expense tracker: every show you go to becomes a 3D iron ticket you tear when you get back.</strong>
</p>

<p align="center">
  <a href="https://ritual-red-xi.vercel.app"><strong>Live demo → ritual-red-xi.vercel.app</strong></a>
  &nbsp;·&nbsp;
  <a href="docs/case-study.md">Case study</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-black?style=flat-square&labelColor=2b0e14&logo=next.js" alt="Next.js">
  <img src="https://img.shields.io/badge/TypeScript-5-blue?style=flat-square&labelColor=2b0e14&logo=typescript" alt="TypeScript">
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?style=flat-square&labelColor=2b0e14&logo=supabase" alt="Supabase">
  <img src="https://img.shields.io/badge/License-MIT-green?style=flat-square&labelColor=2b0e14" alt="License">
  <img src="https://img.shields.io/github/actions/workflow/status/Lantieridev/Ritual/ci.yml?branch=main&style=flat-square&labelColor=2b0e14&label=CI" alt="CI">
</p>

<p align="center">
  <img src="docs/images/tour.gif" alt="Tour of Ritual: home, search, archive and stats" width="80%">
</p>

## Try it in one click

Open the [live demo](https://ritual-red-xi.vercel.app), go to the login page and press **"Entrar como demo"**. No signup and no password: the button signs you in to a real account loaded with invented data (47 shows, 63 expenses, a 3D ticket for an upcoming gig). The account is reset every night by a cron job, so feel free to break things.

> The interface is in Spanish (Argentine) because the product is built for Argentine concertgoers. The code, docs and commits are in English.

## Screenshots

Desktop (1440 px):

| Home | Search |
|---|---|
| ![Home with the 3D ticket](docs/images/shots/desktop-home.png) | ![Search](docs/images/shots/desktop-search.png) |
| **Archive** | **Stats ("Números")** |
| ![Archive](docs/images/shots/desktop-archive.png) | ![Stats](docs/images/shots/desktop-numbers.png) |

Mobile (iPhone 13, installable PWA with a bottom tab bar):

<p align="center">
  <img src="docs/images/mobile-strip.png" alt="Mobile home, search and archive" width="90%">
</p>

<details>
<summary>More: expenses and mobile stats</summary>

| Expenses (mobile) | Stats (mobile) |
|---|---|
| ![Mobile expenses](docs/images/shots/mobile-expenses.png) | ![Mobile stats](docs/images/shots/mobile-numbers.png) |

</details>

## Features

- **Home that adapts to your day**: tonight's show with your ticket, a countdown to the next one, "how was it?" the morning after, a memory from a year ago, a guided first run.
- **Itinerary and archive**: mark shows as *interested / going / went*, rate and review them, browse artists, venues and festivals as pages of their own.
- **3D ticket**: every show you plan is an iron ticket rendered with procedural PBR textures in the browser (Three.js, self-hosted, textures baked at build time).
- **Expenses**: tickets, transport, food and merch per show, with category breakdown. **Offline-first**: the outbox lives in IndexedDB and syncs when the signal comes back ([ADR 0005](docs/adr/0005-offline-expense-outbox.md)).
- **Stats and Wrapped**: yearly numbers, most repeated band, hearing-protection tracking and an animated *Wrapped* story.
- **Recommendations**: unified ranking from your taste profile, attendance history and wishlist.
- **Catalog moderation**: a moderator queue (merge duplicates, approve entities), plus a custom [MCP server](mcp/) for moderation from an AI client.
- **Daily data pipelines**: an external job ingests discovered events into the database for moderator review; Vercel cron jobs refresh artist importance and Last.fm imports, and deliver notifications.
- **Security**: TOTP two-step verification, RLS everywhere, hardened headers (see below).
- **PWA**: installable, with a service worker that opens the app and the expense form with no signal.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, React 19, Server Components + server actions), TypeScript |
| UI | Tailwind CSS 4, design tokens as CSS variables |
| API | In-process GraphQL: Pothos (code-first schema, Relay), GraphQL Yoga, DataLoader (no N+1), urql on the client |
| Data | Supabase: PostgreSQL, Auth with TOTP MFA, Storage, Row-Level Security |
| Offline / PWA | Serwist service worker, IndexedDB outbox |
| Observability | Sentry, a `cron_runs` table so jobs report their real outcome |
| Hosting | Vercel (with Vercel Cron) |
| Tests | Vitest + Testing Library, pgTAP, Playwright |
| CI | GitHub Actions (least-privilege token, actions pinned by SHA), Dependabot, OpenSSF Scorecard |

## Architecture

```mermaid
flowchart TB
    Browser["Browser / PWA<br/>Client Components · urql · IndexedDB outbox"]

    subgraph Vercel["Vercel"]
        Proxy["proxy.ts<br/>session refresh + auth guard + MFA (aal2) check"]
        subgraph Next["Next.js 16 · App Router"]
            RSC["Server Components<br/>(app/)"]
            Actions["Server actions"]
            Gql["/api/graphql<br/>Pothos + Yoga + DataLoader"]
            Domains["src/domains/*<br/>artists · events · expenses · festivals<br/>venues · stats · taste · moderation · ..."]
        end
        Cron["Vercel Cron<br/>/api/cron/* (CRON_SECRET)"]
    end

    subgraph Supa["Supabase"]
        Auth["Auth + TOTP MFA"]
        PG[("PostgreSQL<br/>RLS + restrictive aal2 policies")]
        Storage["Storage<br/>event-photos"]
    end

    External["External sources<br/>Last.fm · Spotify · Setlist.fm · Ticketmaster"]

    Browser --> Proxy --> RSC
    Browser --> Actions
    Browser --> Gql
    RSC --> Domains
    Actions --> Domains
    Gql --> Domains
    Domains -->|"user JWT (RLS applies)"| PG
    Domains --> Storage
    Proxy --> Auth
    Cron -->|"service role"| PG
    Cron -.->|"optional, degrades without keys"| External
```

Reads and writes go through domain services (`src/domains/*`) that talk to Supabase with the **user's JWT**, so Row-Level Security is the authority and the app code is a convenience layer on top. The service role is used only by cron jobs. More in [`docs/architecture.md`](docs/architecture.md) and the [ADRs](docs/adr/README.md).

## Security

Security was audited and fixed in the open, with each finding tracked as an issue and closed by a PR that ships a failing-first pgTAP test.

- **RLS everywhere, then hardened.** A column-level `REVOKE` that let any user make themselves admin was voided by a later table-level `GRANT` ([#110](https://github.com/Lantieridev/Ritual/issues/110)); it is now enforced by a trigger. Moderation-queue bypass, upload bucket abuse and exposed `SECURITY DEFINER` RPCs were closed in the same pass ([#143](https://github.com/Lantieridev/Ritual/pull/143), [#93](https://github.com/Lantieridev/Ritual/pull/93)).
- **MFA is enforced by the database, not only by the proxy.** A password-only (`aal1`) session is still a valid JWT, so restrictive RLS policies require `aal2` for users with a verified factor, on private tables and on every write ([#166](https://github.com/Lantieridev/Ritual/issues/166), [#186](https://github.com/Lantieridev/Ritual/pull/186)).
- **Edit policy on verified data.** Only moderators edit verified events; creators edit their own only while unverified. Ticket links must be http(s) ([#168](https://github.com/Lantieridev/Ritual/issues/168)).
- **CSP and headers.** `Content-Security-Policy` with `frame-ancestors 'none'`, and `unsafe-eval` allowed **only in development** for React Refresh ([#175](https://github.com/Lantieridev/Ritual/issues/175), [#190](https://github.com/Lantieridev/Ritual/pull/190)).
- **Silent failures count as bugs.** PostgREST returns no error when RLS blocks a write, so writes now select the affected row and fail loudly ([#170](https://github.com/Lantieridev/Ritual/issues/170)).
- **Supply chain.** Dependabot, `npm audit` fixes tracked as issues, CI with a read-only token and SHA-pinned actions. See [`SECURITY.md`](SECURITY.md).

## Testing

| Layer | What | Size |
|---|---|---|
| Unit / component | Vitest + Testing Library: domain services, GraphQL resolvers, UI | **2,543 tests in 282 files** |
| Database | pgTAP: RLS policies, role escalation, MFA `aal2`, RPC privileges, demo-account isolation | **178 assertions in 13 files** |
| End to end | Playwright: home states, search, archive, profile, band page (mobile and desktop) and an offline-expenses PWA flow | **18 tests in 7 specs** |

CI runs lint, `tsc --noEmit` and the unit suite, and runs the pgTAP suite against a real local Supabase (`supabase db start` + `supabase test db`) on every push and PR. Security fixes follow a rule: the pgTAP test must fail before the migration and pass after.

## Run it locally

Requirements: Node `24.x` (see `package.json` `engines.node`) and a [Supabase](https://supabase.com) project (free tier is enough) or the Supabase CLI with Docker.

```bash
git clone https://github.com/Lantieridev/Ritual.git
cd Ritual
npm install
cp .env.example .env.local   # fill in the values below
npm run dev                  # http://localhost:3000
```

Minimum environment:

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Optional: each feature degrades gracefully if its key is missing (ADR 0003)
LASTFM_API_KEY=
SETLISTFM_API_KEY=
SPOTIFY_CLIENT_ID=
SPOTIFY_CLIENT_SECRET=
TICKETMASTER_API_KEY=
```

Apply the schema with `npx supabase db push` (or `supabase start` for a local stack). Then:

```bash
npm test               # unit + component
npm run lint && npx tsc --noEmit
npm run i18n:check     # verify en / es-AR dictionary parity
npm run build          # production build + service worker publish
supabase test db       # pgTAP (needs Docker)
npm run test:e2e       # Playwright
```

## Project layout

```
app/            Next.js routes and pages
src/core/       shared UI, Supabase clients, utilities
src/domains/    business logic split by domain
src/graphql/    Pothos schema and Yoga handler
supabase/       migrations and pgTAP tests
mcp/            MCP server for catalog moderation
docs/           architecture, ADRs, case study
```

## Contributing and license

Issues and PRs are welcome; read [`CONTRIBUTING.md`](CONTRIBUTING.md) first. MIT licensed, see [`LICENSE`](LICENSE). The 3D ticket texture workflow is documented in `scripts/bake-ticket-textures.mjs`.
