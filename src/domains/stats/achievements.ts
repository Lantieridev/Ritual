import type { StatsData } from './data'

/**
 * Pura, sin I/O — mismo criterio que aggregate.ts. Deriva de datos que
 * `getPersonalStats` ya calcula, no agrega ninguna tabla de tracking nueva
 * (issue #61): un logro es sólo una lectura distinta de números que ya
 * existen, nunca un estado que haya que persistir o mantener sincronizado.
 *
 * Ningún logro pide un dato que el usuario no haya cargado ya como parte
 * del uso normal — no hay ninguno atado a `rainyShows`: ese campo siempre
 * da 0 hoy porque `getPersonalStats` todavía no resuelve clima por evento
 * (ver el comentario en `data.ts`), así que un logro basado en eso sería
 * un logro que nadie puede desbloquear nunca, no una meta real.
 */
export interface Achievement {
    id: string
    label: string
    description: string
    unlocked: boolean
    current: number
    target: number
    /**
     * What the badge shows under its name: the value reached when unlocked
     * ("3 países", "Divididos ×7") or the real progress when locked ("44 / 50").
     * Always derived from the same numbers as `unlocked`, never invented.
     */
    detail: string
}

/** A numeric threshold achievement: `current` against `target`, in `unit`s. */
function tier(
    id: string,
    label: string,
    description: string,
    current: number,
    target: number,
    unit: [one: string, many: string]
): Achievement {
    const unlocked = current >= target
    return {
        id,
        label,
        description,
        unlocked,
        current,
        target,
        detail: unlocked ? `${current} ${current === 1 ? unit[0] : unit[1]}` : `${current} / ${target}`,
    }
}

/**
 * Returns the locked achievement closest to completion (highest ratio `current / target`),
 * or `null` when all achievements are unlocked.
 */
export function getNextAchievement(achievements: Achievement[]): Achievement | null {
    const locked = achievements.filter((a) => !a.unlocked && a.target > 0)
    if (locked.length === 0) return null
    return locked.reduce((best, item) =>
        item.current / item.target > best.current / best.target ? item : best
    )
}

export function computeAchievements(stats: StatsData): Achievement[] {
    const topArtist = stats.topArtists[0]
    const topArtistCount = topArtist?.count ?? 0
    const fanFiel = tier('fan-fiel', 'Fan fiel', 'Viste al mismo artista 3 veces', topArtistCount, 3, ['vez', 'veces'])
    if (fanFiel.unlocked && topArtist) fanFiel.detail = `${topArtist.name} ×${topArtist.count}`

    return [
        tier('primer-talon', 'Primer talón', 'Marcá tu primer show como "Fui"', stats.showsAttended, 1, ['show', 'shows']),
        tier('diez-rituales', 'Diez rituales', '10 shows en tu archivo', stats.showsAttended, 10, ['show', 'shows']),
        tier('veinticinco-rituales', 'Veinticinco rituales', '25 shows en tu archivo', stats.showsAttended, 25, ['show', 'shows']),
        // Next tiers after "Veinticinco": same metric, bigger goal.
        tier('cincuenta', 'Cincuenta', '50 shows en tu archivo', stats.showsAttended, 50, ['show', 'shows']),
        tier('cien', 'Cien', '100 shows en tu archivo', stats.showsAttended, 100, ['show', 'shows']),
        tier('explorador', 'Explorador', '5 sedes distintas', stats.uniqueVenues, 5, ['sede', 'sedes']),
        tier('multi-ciudad', 'Multi-ciudad', '3 ciudades distintas', stats.uniqueCities.length, 3, ['ciudad', 'ciudades']),
        tier('trotamundos', 'Trotamundos', 'Shows en 2 países distintos', stats.uniqueCountries.length, 2, ['país', 'países']),
        fanFiel,
        tier('critico', 'Crítico', 'Calificaste 10 shows', stats.totalRated, 10, ['show', 'shows']),
    ]
}
