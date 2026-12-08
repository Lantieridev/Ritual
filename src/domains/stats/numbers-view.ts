import type { StatsData } from '@/src/domains/stats/data'

/**
 * Pure view-model helpers for /stats (Números): no I/O, so the page stays
 * layout only and the grouping rules are testable on their own.
 */

export interface YearBar {
    year: string
    attended: number
    upcoming: number
    /** Year with the most attended shows (ties: the most recent). Upcoming never counts. */
    isRecord: boolean
    /** Bar height, % of the tallest bar (attended + upcoming). */
    totalPct: number
    /** Filled part of the bar, % of the tallest bar. */
    attendedPct: number
}

export function buildYearBars(
    showsByYear: Record<string, number>,
    upcomingByYear: Record<string, number>
): YearBar[] {
    const years = Array.from(new Set([...Object.keys(showsByYear), ...Object.keys(upcomingByYear)])).sort(
        (a, b) => Number(a) - Number(b)
    )
    const rows = years.map((year) => ({
        year,
        attended: showsByYear[year] ?? 0,
        upcoming: upcomingByYear[year] ?? 0,
    }))
    const tallest = Math.max(...rows.map((r) => r.attended + r.upcoming), 1)
    const maxAttended = Math.max(...rows.map((r) => r.attended), 0)
    // Ascending order + `>=`: on a tie the latest year ends up as the record.
    let recordYear: string | null = null
    if (maxAttended > 0) for (const r of rows) if (r.attended === maxAttended) recordYear = r.year

    return rows.map((r) => ({
        ...r,
        isRecord: r.year === recordYear,
        totalPct: ((r.attended + r.upcoming) / tallest) * 100,
        attendedPct: (r.attended / tallest) * 100,
    }))
}

type ScopeInput = Pick<StatsData, 'showsByYear' | 'uniqueArtists' | 'uniqueVenues' | 'uniqueCities' | 'uniqueCountries'>

export interface ScopePart {
    count: number
    label: string
}

/** "En X años: A artistas, S sedes, C ciudades y P países" — the numbers behind that sentence. */
export function describeScope(stats: ScopeInput): { years: number; parts: ScopePart[] } {
    const years = Object.keys(stats.showsByYear).map(Number)
    const span = years.length > 0 ? Math.max(...years) - Math.min(...years) + 1 : 0
    const noun = (n: number, one: string, many: string) => (n === 1 ? one : many)
    const candidates: ScopePart[] = [
        { count: stats.uniqueArtists, label: noun(stats.uniqueArtists, 'artista', 'artistas') },
        { count: stats.uniqueVenues, label: noun(stats.uniqueVenues, 'sede', 'sedes') },
        { count: stats.uniqueCities.length, label: noun(stats.uniqueCities.length, 'ciudad', 'ciudades') },
        { count: stats.uniqueCountries.length, label: noun(stats.uniqueCountries.length, 'país', 'países') },
    ]
    return { years: span, parts: candidates.filter((p) => p.count > 0) }
}

/** "a, b y c" — Spanish list join. */
export function joinList(items: string[]): string {
    if (items.length <= 1) return items.join('')
    return `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`
}

/** Year the "Ver Wrapped" button points at: the current one if it has shows, else the latest past year with shows. */
export function wrappedYearFor(showsByYear: Record<string, number>, now: Date = new Date()): number {
    const current = now.getFullYear()
    const past = Object.keys(showsByYear)
        .map(Number)
        .filter((y) => y <= current && showsByYear[String(y)] > 0)
    return past.length > 0 ? Math.max(...past) : current
}
