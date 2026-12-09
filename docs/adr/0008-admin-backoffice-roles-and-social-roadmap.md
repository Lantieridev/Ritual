# 8. Admin Back Office, Role Model, and Social Network Roadmap

Date: 2026-12-09
Status: Proposed

## Context

Ritual currently has a minimal admin area (`/admin`) that acts as a moderation queue for catalog entities (artists, venues, events). The home page hero displays a hardcoded/static or seed-based showcase (e.g., Bandalos Chinos in fixtures/tests), and there is no way for staff to curate featured events, view aggregated KPIs, inspect telemetry/observability, or manage users and roles.

Looking ahead, Ritual will evolve into a social network for live music (posts, comments, follows, friends, reports, blocks). We need a coherent architecture for:
1. What `/admin` already does vs. what it needs.
2. A role model that supports today's catalog + moderation and tomorrow's social features.
3. How roles are stored and enforced (RLS + server checks + MFA).
4. A phased roadmap in reviewable slices (~400 lines each).

## Current Admin Inventory

- **Routing & Guard**: `app/admin/layout.tsx` and `app/admin/page.tsx` call `requireModeratorPage()` (`src/core/auth/moderator-guard.ts`), which checks `get_user_role(auth.uid())` and redirects unauthenticated users to `/login` and non-staff to `/`.
- **Moderation Queue**:
  - `app/admin/moderacion/artistas/page.tsx`
  - `app/admin/moderacion/sedes/page.tsx`
  - `app/admin/moderacion/eventos/page.tsx`
- **Database & RLS**:
  - `public.user_role` enum: `'usuario' | 'moderador' | 'admin'` on `public.profiles.role`.
  - `public.get_user_role(user_id)` (SECURITY DEFINER) + `public.mfa_satisfied()` (enforces `aal2` when MFA is enrolled, with demo-session exemption).
  - `public.assign_user_role(target_user_id, new_role)` RPC (only `admin` can call; `REVOKE UPDATE (role) ON public.profiles FROM authenticated`).
  - `public.can_edit_event(p_event_id)` for event ownership/staff checks.
- **Observability**: Sentry is configured (`sentry.client.config.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts`), but not surfaced in `/admin`.
- **Missing**: Dashboard/KPIs, content management (featured hero events, festivals), user/role management UI (`/admin/usuarios` is a disabled link), reports queue, telemetry/observability view, and an admin audit log.

## Decision

### 1. Role Model

We extend `public.user_role` (or pair it with capability flags) to 5 roles:

| Role | Purpose |
| :--- | :--- |
| `usuario` | Default fan/attendee account. |
| `verificado` | Verified artist, producer, or venue representative (badge, official event/lineup claims, analytics on own shows). |
| `moderador` | Community & catalog moderator (approve/reject catalog, handle social reports, curate featured events). |
| `admin` | Platform administrator (all moderator powers + manage users/roles, telemetry, system config). |
| `superadmin` | Break-glass owner role (manage `admin`s, destructive/billing/security-critical actions). |

### 2. Permission Matrix (Today + Future Social)

| Capability | `usuario` | `verificado` | `moderador` | `admin` | `superadmin` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Browse, check-in, rate, personal stats | Yes | Yes | Yes | Yes | Yes |
| Submit catalog items (pending review) | Yes | Yes | Yes | Yes | Yes |
| Publish/edit own official artist/venue/event | No | Yes (scoped) | Yes | Yes | Yes |
| Social: post, comment, follow, friend, block | Yes | Yes | Yes | Yes | Yes |
| Social: report content/users | Yes | Yes | Yes | Yes | Yes |
| Moderation queue (artists, venues, events) | No | No | Yes | Yes | Yes |
| Curate home hero (`featured_events`) | No | No | Yes | Yes | Yes |
| Handle social reports (hide/warn/ban) | No | No | Yes | Yes | Yes |
| View admin dashboard & telemetry | No | No | Read-only | Yes | Yes |
| Assign roles (`usuario`..`moderador`) | No | No | No | Yes | Yes |
| Assign `admin` / `superadmin` & audit export | No | No | No | No | Yes |

### 3. Storage & Enforcement

- **Storage**: `public.profiles.role` (`public.user_role` enum) remains the single source of truth, protected by `REVOKE UPDATE (role) ON public.profiles FROM authenticated` and mutated only via `assign_user_role`.
- **RLS**: Every staff table (`featured_events`, `admin_audit_log`, moderation/report tables) enforces `get_user_role(auth.uid()) IN (...) AND public.mfa_satisfied()`.
- **MFA**: Staff (`moderador`, `admin`, `superadmin`) must have `aal2` for write operations in RLS and in server-side guards.
- **Audit Log**: `public.admin_audit_log` records `(id, actor_id, action, target_type, target_id, metadata, created_at)` for all staff mutations.

### 4. Admin Sections Roadmap & Build Order (~400-line slices)

1. **Slice 1 (This PR)**: `featured_events` table + RLS (`aal2`), `admin_audit_log` table, `/admin/destacados` UI to add/reorder/deactivate featured events, and accessible home hero slider with fallback to upcoming events.
2. **Slice 2**: Role enum expansion (`verificado`, `superadmin`) + `assign_user_role` hierarchy rules + `/admin/usuarios` management UI.
3. **Slice 3**: `/admin` Dashboard (aggregated KPIs: active users, events, pending moderation, featured clicks) + `/admin/auditoria` viewer.
4. **Slice 4**: `/admin/telemetria` (Sentry/Vercel Analytics links & health summary, app error/job status).
5. **Slice 5+**: Social network primitives (posts, comments, follows, friends, blocks, reports) + `/admin/reportes` moderation queue.

## Consequences

- **Positive**: Clear separation between fan, verified creator, and staff roles; MFA-enforced RLS prevents privilege escalation even via direct PostgREST calls; incremental ~400-line slices keep PRs reviewable.
- **Negative**: Expanding a Postgres `ENUM` requires careful migration ordering (`ALTER TYPE ... ADD VALUE` cannot run inside a transaction block in older Postgres, though Supabase supports it in separate statements).
