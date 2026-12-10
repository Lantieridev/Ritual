Objective: one coherent attendance and ticket model (states, transitions, ticket ownership, festivals by day/pass) and a home hero driven by it.
Branch: feat/attendance-system, one PR per work unit, merged into main when CI is green. Delivery: ask-on-risk. Tests: Vitest (`npx vitest run`), `npx tsc --noEmit`, `npx eslint`.

## Specs

S1. The 3D ticket shows only when the user has a ticket for that upcoming show. User: "quizá la entrada solo deberia aparecer si el evento ese que se aproxima, vos tenes entrada, habria que ver bien que aparece en el hero de cada usuario" / "hacer un sistema pensado".
- Guests never see a ticket (reverts the guest sample ticket of #380).
- Hero per user state (approved table): guest → featured show, no ticket; no shows → welcome; only "Me interesa" → nearest one with "¿Vas a ir?", no ticket; "Voy" without ticket → countdown + draft ticket (outline) + "¿Ya la sacaste?" and the event's ticket_url when present; "Tengo entrada" → countdown + iron 3D ticket; show today → ticket in front, "Abrir mi entrada"; next day → torn stub + "¿Qué tal estuvo?"; only past shows → memory/anniversary, no ticket.
- The ticket prints the user's real zone (`attendance.zone`), not a hardcoded "Campo general".
- Long titles never run under the ticket column on desktop.

S2. Attendance states are reviewed and consistent. User: "habria que revisar bien los estados, tipo el voy, quiero ir, etc".
- Future show: "Me interesa" (`interested`), "Voy" (`going`). With "Voy": a "Tengo entrada" toggle (`attendance.has_ticket`) plus the zone.
- Past show: "Fui" (`went`), "No fui" (`missed`). Future show: "No voy" also stores `missed` (L10), so the show stops being suggested or reminded.
- One label per state everywhere (no "Voy a ir"/"Voy", "Fui"/"Fui ✓"/"Vividos" variants). Titles: "¿Vas a ir?" / "¿Fuiste?".
- The server accepts only the statuses that fit the date; on the show's day both "Voy" and "Fui" are valid.
- Nothing changes automatically when the date passes; the next-day hero and notification ask "¿Fuiste?".
- Rating or reviewing a show marks it "Fui".
- Logging an expense in category "Entrada" marks "Tengo entrada".
- `missed` is treated as not attended by every consumer (taste engine, pending prompts, agenda, stats).

S3. Festivals by day or pass. User: "el tema de los festivales es si vas a un dia o varios, y depende de como venda entradas el festival".
- Each festival day (`festival_events`) uses the normal event attendance (S2); the festival's own status is derived from its days ("Vas 2 de 3 días").
- The festival stores how it sells tickets: `ticket_mode` pass / day / both.
- Pass → "Tengo abono" marks the ticket on every day and shows one pass ticket listing the days; day → "Tengo entrada" per day, one ticket per day with its label; both → the user picks.
- Festival-level rating, review and seen artists stay.

S4. No reason for not going. User: "no metería lo de razon por la que no fuiste".
- "No fui" is a plain state; the unused `attendance.missed_reasons` column is dropped.

S5 (later, not in this feature). User: "tmb quiero mas adelante que puedas cargar el qr de tu entrada , estilo wallet y que tengas el qr y demas todo centralizado aca, pensando en la futura app mobile claro". Tracked as a GitHub issue; `has_ticket` is the hook it builds on.

## Tasks

| ID | Specs | Route | Status | Commit |
|---|---|---|---|---|
| T1 DB: has_ticket, ticket triggers, festivals.ticket_mode, festival_attendance.has_pass, drop missed_reasons, demo categories | S1 S2 S3 S4 | inline (prod apply) | done: applied to production and verified | PR #384 |
| T2 Server: status/date validation, ticket toggle + zone, saveMemory → went, remove MissedReason | S2 S4 | Orca worker | done | PR #385 |
| T3 UI: attendance buttons, labels, ticket toggle, reminder banner, agenda; consumers of `missed`; demo data | S2 | Orca worker | done | PR #386 |
| T4 Home hero state machine + ticket conditions + zone + title fit | S1 | Orca worker | done | PR #388 |
| T5 Festivals by day / pass | S3 | Orca worker | done | PR #387 |
| T6 "No voy" stored as `missed` on future shows, shared statusLabel, festival pass covers days marked later | S2 S3 | inline | done | PR #389 |

## Log

L1 (2026-12-10, user, verbatim): "quizá la entrada solo deberia aparecer si el evento ese que se aproxima, vos tenes entrada, habria que ver bien que aparece en el hero de cada usuario / hacer un sistema pensado"
L2 (2026-12-10, user): "es que si, habria que revisar bien los estados, tipo el voy, quiero ir, etc"
L3 (2026-12-10, user): "el tema de los festivales es si vas a un dia o varios, y depende de como venda entradas el festival"
L4 (2026-12-10, user): "no metería lo de razon por la que no fuiste" — taken as approval of the proposed system minus missed reasons.
L5 Map of the current model (read-only exploration): no ticket field exists; `going` is used as a ticket proxy; `missed` is half-wired (labelled "No voy" and "Me lo perdí", counted as interested by the taste engine, still triggers "Confirmar si fuiste"); no server date validation; `saveMemory` can leave `interested`; festival_attendance duplicates status without days; demo expenses used "Entradas"/"Comida" while the real categories are "Entrada"/"Comida y bebida".
L6 Production data before T1: attendance going 5, interested 1, went 49; missed_reasons never used; all expenses belong to the demo user.
L7 (2026-12-10, user): "si me gusta mas ese sistema, tmb quiero mas adelante que puedas cargar el qr de tu entrada , estilo wallet y que tengas el qr y demas todo centralizado aca, pensando en la futura app mobile claro" → S5, later.
L8 T1 applied to production: has_ticket/ticket_mode/has_pass added, both triggers live, missed_reasons dropped, demo categories fixed (Entrada 41, Comida y bebida 10), 41 went rows with ticket expenses got has_ticket.
L9 T2 merged as PR #385 (server date rules, setTicket, saveMemory → went). T3, T4, T5 launched in parallel as Orca workers with disjoint edit surfaces.
L10 (2026-12-10, user): "vos deberías poder decir también si ya sabes que no vas que no vas así, no te lo vive recordando Más allá de que sea un show de alguien en el que vos seguís. Estaría bueno que no te lo esté recordando si capaz el mismo día que ella hoy tocan tal" → future "No voy" keeps a `missed` row instead of deleting it; recommendations already skip any event with a row, reminders only fire for interested/going.
L11 T3 (#386), T5 (#387), T4 (#388) and T6 (#389) merged with green CI. Full suite green except the known onboarding-i18n timeout that passes alone. All tasks done; next: screenshots of each hero state, and the notification system (pending user OK).
