# Ritual: case study

A live-music diary, itinerary and expense tracker for concertgoers. Solo project, built end to end: product, design, frontend, API, database, security, CI and deploy. [Live demo](https://ritual-red-xi.vercel.app) (press "Entrar como demo") · [Repository](https://github.com/Lantieridev/Ritual)

## 1. The problem

Anyone who goes to concerts in Argentina keeps their live-music life scattered: tickets in email and screenshots, expenses in a notes app or nowhere, memories in a group chat, and the lineup of every festival on a different site. Two details made it a good product problem rather than a generic CRUD app:

- **Bad signal where it matters.** Expenses are logged on the spot, standing in a stadium queue, exactly where mobile data fails.
- **A shared catalog with untrusted contributors.** Artists, venues and events are shared by all users, so someone has to keep duplicates and bad data out.

The goal was a product people would open the morning after a show, with the engineering discipline of a system that has real users: a hostile-input threat model, a database that defends itself, and tests that pin the rules.

## 2. Decisions and trade-offs

**Next.js App Router with Server Components and server actions.** Most screens are read-heavy and personalised, so rendering on the server next to the data was a natural fit. Trade-off: the framework moves fast (Next 16, React 19), so dependency upgrades are frequent. CI and Dependabot make that routine instead of risky.

**Supabase (Postgres + Auth + Storage) instead of a custom backend.** One managed system gives relational integrity, Auth with TOTP MFA and file storage. The price is that the security model lives in the database, which turned out to be the right place for it (see the bugs below). The client is split by execution context (browser, server, proxy) so a service-role key can never end up in a client bundle ([ADR 0002](adr/0002-supabase-client-split-by-execution-context.md)).

**An in-process GraphQL API (Pothos + Yoga + DataLoader) next to server actions.** The client needs flexible, cacheable reads (urql), and the artist/event/venue graph is a classic N+1 trap. DataLoader fixed it ([#64](https://github.com/Lantieridev/Ritual/issues/64)). Trade-off: two ways to talk to the backend. The rule is that GraphQL owns reads and the data graph, server actions own form mutations, and both go through the same domain services so business rules live in one place.

**Domain folders instead of layers.** `src/domains/<name>` holds service, UI and tests together, and `src/core` holds only what is truly shared ([ADR 0001](adr/0001-domain-based-folder-structure.md)). Trade-off: a little duplication between domains, accepted in exchange for features that can be read, changed and deleted as a unit.

**Offline-first expenses with a hand-built outbox.** Instead of a generic sync library, expenses are written to an IndexedDB outbox first and flushed on `online` and `visibilitychange`, oldest first, with an idempotency `client_id`. Every outbox entry has an owner, because the outbox lives on the device and not in the account: without that, user B logging in on the same phone would upload user A's expenses ([ADR 0005](adr/0005-offline-expense-outbox.md)). Trade-off: more code to own than an off-the-shelf solution, but exact control over conflict and ownership rules.

**Event discovery lives outside the app.** Ritual reads events only from its database and from official APIs. An external job reads ticketing and venue agendas allowed by their `robots.txt` and sends what it finds to a staging table that a moderator reviews ([ADR 0010](adr/0010-discovered-events-ingestion.md)). Trade-off: new shows appear after review instead of immediately.

**Every external API key is optional.** A missing Last.fm or Spotify key degrades one feature instead of breaking the build ([ADR 0003](adr/0003-optional-external-api-keys-graceful-degradation.md)). It also lets anyone run the project with only Supabase credentials.

**A real demo account instead of a mock.** Recruiters and users get one click into an account with real RLS, real data and the real UI. Demo rows are isolated with restrictive policies, the account cannot change its password, and a nightly cron reseeds it. Trade-off: it needed its own hardening PR ([#163](https://github.com/Lantieridev/Ritual/pull/163)), because a shared public account is an attack surface.

## 3. The hardest bugs

These are all real findings from a self-audit, each tracked as an issue and closed by a PR with a test that failed first.

### A column `REVOKE` that did nothing: privilege escalation to admin ([#110](https://github.com/Lantieridev/Ritual/issues/110), fixed in [#143](https://github.com/Lantieridev/Ritual/pull/143))
Migration `20260823202400_user_roles.sql` did `REVOKE UPDATE (role) ON profiles FROM authenticated`. A later migration re-granted `UPDATE` on the whole table. In PostgreSQL effective access is the *union* of table and column privileges, so the revoke subtracted nothing and any signed-in user could `PATCH` their own `role` to `admin` through the public REST API.
**Fix:** stop relying on grants for an invariant. A `BEFORE INSERT/UPDATE` trigger on `profiles` rejects role changes unless the session has no end user (service role, signup trigger, seeds) or the caller is an admin. The same migration forced `status = 'unverified'` on catalog inserts by non-moderators ([#111](https://github.com/Lantieridev/Ritual/issues/111)), restricted the photo bucket to users who attended the event ([#113](https://github.com/Lantieridev/Ritual/issues/113)) and limited `SECURITY DEFINER` RPCs ([#99](https://github.com/Lantieridev/Ritual/issues/99)). 23 pgTAP assertions guard it.
**Lesson:** an invariant that matters belongs in a trigger or a restrictive policy, not in a grant that a later migration can silently undo.

### Two-step verification that only the proxy enforced ([#166](https://github.com/Lantieridev/Ritual/issues/166), fixed in [#186](https://github.com/Lantieridev/Ritual/pull/186))
TOTP MFA was added in [#161](https://github.com/Lantieridev/Ritual/pull/161) and checked in `proxy.ts`. But a password-only (`aal1`) session is still a valid Supabase JWT: anyone holding the public anon key could skip the app and talk to the database directly. `grep aal supabase/migrations` returned nothing.
**Fix:** restrictive RLS policies that require `aal2` for users with a verified factor, on every private table and every write including storage; `get_user_role` applies the same rule, so an `aal1` moderator has no moderator powers. The proxy matcher was also narrowed so it no longer skipped dynamic routes that merely ended in an image extension. The new `rls_hardening.test.sql` failed 22 of 24 assertions before the migration and passed after.
**Lesson:** the proxy is UX; the database is the security boundary.

### Writes that "succeeded" while changing nothing ([#170](https://github.com/Lantieridev/Ritual/issues/170), [#188](https://github.com/Lantieridev/Ritual/pull/188))
PostgREST returns no error when RLS blocks an `UPDATE` or `DELETE` and 0 rows are affected. Once the RLS hardening above landed, several actions would have reported success to the user while doing nothing. Event update, expense update and expense delete now select the affected row and return a not-found/forbidden error when it is empty, and the lineup is not touched if the event update affected nothing. Earlier, the same class of bug had appeared in festival and show-mode deletes (`ba61f11`).

### Open edits on verified data ([#168](https://github.com/Lantieridev/Ritual/issues/168))
The policy `using (true)` let any authenticated user rewrite the date, name or ticket link of a moderator-verified event: a phishing vector with a throwaway account. The collaborative-editing idea was kept, but verified rows are now editable only by moderators, creators edit their own only while unverified, imports with no creator are moderator-only, and ticket URLs must be http(s).

### A transient error turned into a permanent rejection ([#100](https://github.com/Lantieridev/Ritual/issues/100), [#142](https://github.com/Lantieridev/Ritual/pull/142))
In the offline outbox, a retry with an already-used `client_id` hits a unique violation (`23505`), and the code looks up the existing row to acknowledge it. If *that* lookup failed transiently, the original `23505` was returned as a final rejection, so the client marked a successfully saved expense as `failed` forever. The fix distinguishes "already saved" from "could not check", and keeps the entry in the queue for retry. In the same PR, `ilike` wildcards in user-supplied search strings were escaped.

### Cron jobs that lied about their health ([#181](https://github.com/Lantieridev/Ritual/issues/181), [#192](https://github.com/Lantieridev/Ritual/pull/192), [#173](https://github.com/Lantieridev/Ritual/issues/173), [#193](https://github.com/Lantieridev/Ritual/pull/193))
The former external-source sync cron did one sequential upsert per event, ignored write errors when computing `ok`, and could hit the 300 s function limit without recording a run. The post-show reminder silently truncated at the 1,000-row PostgREST page limit. Fixes: batched upserts, a run budget, failures counted into `ok`, and paging through attendance and expenses. Earlier work had already made the sync stop reporting success when it failed (`95a7c10`), and fixed a timezone bug class that only appears on a UTC server (`2dfc0d3`).

### Moderation merges that destroyed data ([#71](https://github.com/Lantieridev/Ritual/issues/71), fixed in [#106](https://github.com/Lantieridev/Ritual/commit/a6b7433))
`merge_events()` moved photos, attendance and lineups but not expenses, festival links or checklists. Because of `ON DELETE SET NULL` / `CASCADE`, merging two duplicate events silently detached expenses from their show and deleted checklists. The function now re-points every dependent table before deleting the source row.

## 4. Results

- **Shipped and live**: production on Vercel, installable PWA, 6 scheduled jobs, TOTP MFA, a public one-click demo.
- **Tested at three levels**: 2,543 unit/component tests (282 files), 178 pgTAP assertions on the policies and functions (13 files), 18 Playwright tests including an offline-expenses flow.
- **A database that defends itself**: the audit found 15+ security and correctness issues; all were closed with failing-first tests, and the invariants live in RLS, triggers and constraints rather than in application code.
- **Healthy delivery**: 300+ commits since February 2026 on short-lived branches and PRs, CI on every push (lint, types, unit, pgTAP against a real Supabase), SHA-pinned actions with a read-only token, Dependabot and OpenSSF Scorecard.
- **Accessibility measured, not guessed**: WCAG AA contrast fixes with measured values, a real screen-reader alternative for the 3D ticket, skip link and landmarks.

## 5. What I would do next

- Restrictive RLS for `festivals` updates (any signed-in user can still edit them, noted in [#186](https://github.com/Lantieridev/Ritual/pull/186)).
- Replace the CSP's `'unsafe-inline'` for scripts with nonces.
- Cursor-based pagination across the catalog queries instead of fixed limits.
