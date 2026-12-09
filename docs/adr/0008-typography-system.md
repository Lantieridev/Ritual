# ADR 0008: Minimal Typography System

- **Status**: Accepted
- **Date**: 2026-12-09
- **Issue**: [#178](https://github.com/Lantieridev/Ritual/issues/178)

## Context

Ritual previously loaded **7 Google Font families** (14 weight variants, 22 `.woff2` files, **295,732 bytes**) in `app/layout.tsx`:
- `Anton` (400) — `--font-display` (51 files)
- `Archivo_Black` (400) — `--font-badge` (1 file)
- `Archivo` (700, 800, 900) — `--font-dense` (15 files)
- `Big_Shoulders` (800, 900) — `--font-subtitle` (15 files; also triggered Turbopack fallback metric warnings)
- `Bebas_Neue` (400) — `--font-figure` (29 files)
- `Space_Mono` (400, 700) — `--font-label` (91 files)
- `Space_Grotesk` (400, 500, 600, 700) — `--font-body` / `--font-sans` (81 files)

Loading seven families increased first-load font payload on every route (including `/login` and `/_not-found`) and reduced visual consistency across pages.

## Decision

Consolidate to **3 font families** (7 weight variants) with `next/font/google` (`subsets: ["latin"]`, `display: "swap"`):

1. **Display (`Anton`, 400)**: Condensed uppercase display for hero headings, section titles, and large numeric figures (`--font-display`, `--font-subtitle`, `--font-figure`, `--font-badge`).
2. **Body / UI (`Space_Grotesk`, 400, 500, 600, 700)**: Primary sans-serif for body copy, buttons, cards, and dense UI text (`--font-sans`, `--font-body`, `--font-dense`).
3. **Mono / Labels (`Space_Mono`, 400, 700)**: Monospace for uppercase metadata labels, timestamps, badges, and micro text (`--font-label`, `--font-mono`).

### Type Scale Tokens (`app/globals.css`)

| Token | Size | Line Height | Letter Spacing |
| --- | --- | --- | --- |
| `--text-display-xl` | `clamp(2.5rem, 6vw, 4.5rem)` | `0.9` | `-0.02em` |
| `--text-display-lg` | `2.25rem` (36px) | `0.95` | `-0.01em` |
| `--text-display-md` | `1.5rem` (24px) | `1.05` | `0em` |
| `--text-body-lg` | `1rem` (16px) | `1.5` | `0em` |
| `--text-body-md` | `0.875rem` (14px) | `1.45` | `0em` |
| `--text-label-md` | `0.75rem` (12px) | `1.3` | `0.12em` |
| `--text-ritual-micro` | `0.6875rem` (11px min) | `1.3` | `0.14em` |

## Consequences

- Eliminates 4 font families (`Archivo_Black`, `Archivo`, `Big_Shoulders`, `Bebas_Neue`) and removes the `Big_Shoulders` Turbopack metric warning.
- Preserves all semantic Tailwind font utilities (`font-display`, `font-body`, `font-label`, `font-dense`, `font-subtitle`, `font-figure`, `font-badge`) by mapping them to the 3 canonical families.
- Enforces a minimum `11px` (`0.6875rem`) floor on micro labels for accessibility.
- Paired with a CI budget check (`scripts/check-bundle-budget.mjs`) to prevent font or JS bundle regressions.
