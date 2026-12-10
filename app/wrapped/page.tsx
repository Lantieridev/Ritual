import type { Metadata } from 'next'
import Link from 'next/link'
import { getStats } from '@/src/domains/stats/service'
import { buildWrappedSummary } from '@/src/domains/stats/wrapped-view'
import { listMyEvents } from '@/src/domains/events/service'
import { listExpenses } from '@/src/domains/expenses/service'
import { groupTotalsByCurrency } from '@/src/domains/expenses/currencies'
import { findProfile } from '@/src/domains/auth/service'
import { getCurrentUserId } from '@/src/core/auth/session'
import { routes } from '@/src/core/lib/routes'
import { parseYearParam } from '@/src/core/lib/validation'
import { formatDate } from '@/src/core/lib/utils'
import { WrappedStories } from '@/src/domains/stats/components/WrappedStories'
import { buildWrappedSlides, formatARS } from '@/src/domains/stats/components/wrapped-slides'
import { getArtistImage } from '@/src/core/lib/artist-image'
import { getViewer } from '@/src/core/auth/session'
import { isDemoAccount } from '@/src/core/auth/demo-account'
import { getDemoArtwork } from '@/src/domains/demo/data'

export const metadata: Metadata = {
    title: 'Tu Wrapped | RITUAL',
    description: 'Tu resumen musical anual — los shows, artistas y momentos del año.',
}

interface PageProps {
    searchParams: Promise<{ year?: string }>
}

export default async function WrappedPage({ searchParams }: PageProps) {
    const { year: yearParam } = await searchParams
    const currentYear = new Date().getFullYear()
    const selectedYear = parseYearParam(yearParam, currentYear)

    const userId = await getCurrentUserId()
    const [stats, allEvents, allExpenses, profile] = await Promise.all([
        getStats(),
        listMyEvents(),
        listExpenses(userId),
        findProfile(userId ?? undefined),
    ])

    const {
        attendedThisYear,
        uniqueArtists,
        uniqueVenues,
        topArtists: topArtistsThisYear,
        topVenues: topVenuesThisYear,
        bestNight,
        availableYears,
        hasData,
    } = buildWrappedSummary(allEvents, stats, selectedYear)

    // Guests and the seeded demo account use the sample photos; everyone else asks the catalogues.
    const viewer = await getViewer()
    const useDemoArt = viewer.kind === 'anonymous' || isDemoAccount(viewer.user)
    const photoFor = async (name: string) => (useDemoArt ? getDemoArtwork(name) : (await getArtistImage(name)).image)
    const bestNightHeadliner = bestNight?.lineups?.[0]?.artists.name ?? null
    const [topArtistPhotos, bestNightPhoto] = await Promise.all([
        Promise.all(topArtistsThisYear.slice(0, 4).map(([name]) => photoFor(name))),
        bestNightHeadliner ? photoFor(bestNightHeadliner) : Promise.resolve(null),
    ])

    const yearPrefix = `${selectedYear}-`
    const spentThisYear = groupTotalsByCurrency(
        allExpenses.filter((e) => (e.date ?? '').startsWith(yearPrefix))
    )
    // Sin sesión no hay @usuario: el visor lo muestra como demo.
    const handle = userId === null ? null : profile?.username || 'vos'

    return (
        <main className="min-h-screen bg-ritual-bg text-ritual-bone pt-[calc(env(safe-area-inset-top)+1.5rem)] md:pt-20 pb-[var(--ritual-mobile-clearance)] md:pb-16">
            <div className="max-w-2xl mx-auto px-6 md:px-8">
                <div className="mb-4 md:mb-10">
                    <Link href={routes.stats} className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text hover:text-ritual-gray-text transition-colors mb-4 inline-block">
                        ← Números
                    </Link>
                    <div className="flex items-end gap-4 flex-wrap">
                        <h1 className="sr-only md:not-sr-only font-display text-5xl uppercase text-ritual-bone">
                            {selectedYear} <span className="text-ritual-gray-text">Wrapped</span>
                        </h1>
                        {availableYears.length > 1 && (
                            <div className="flex gap-1.5 flex-wrap ml-auto">
                                {availableYears.map((y) => (
                                    <Link
                                        key={y}
                                        href={`/wrapped?year=${y}`}
                                        aria-current={y === selectedYear ? 'page' : undefined}
                                        className={`px-3 py-1.5 font-label text-xs ${y === selectedYear ? 'bg-ritual-red text-ritual-bone' : 'border border-ritual-border text-ritual-gray-text hover:text-ritual-gray-text'}`}
                                    >
                                        {y}
                                    </Link>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {!hasData ? (
                    <div className="py-20 text-center">
                        <p className="font-body text-ritual-gray-text text-lg mb-2">Sin shows en {selectedYear}</p>
                        <p className="font-label text-xs text-ritual-gray-text uppercase tracking-[0.1em]">Marcá shows como &quot;Fui&quot; para verlos acá.</p>
                        <Link href={routes.home} className="inline-block mt-6 font-label text-xs text-ritual-red-hover uppercase tracking-[0.1em] underline underline-offset-4">
                            Ver mis recitales →
                        </Link>
                    </div>
                ) : (
                    <>
                        <WrappedStories
                            handle={handle}
                            slides={buildWrappedSlides({
                                selectedYear,
                                showCount: attendedThisYear.length,
                                uniqueVenues,
                                spentThisYear,
                                topArtists: topArtistsThisYear.slice(0, 4).map(([name, count], i) => ({ name, count, image: topArtistPhotos[i] ?? null })),
                                topVenues: topVenuesThisYear,
                                bestNight: bestNight
                                    ? {
                                        title: bestNight.name || bestNightHeadliner || 'Recital',
                                        venue: bestNight.venues?.name ?? null,
                                        rating: bestNight.attendance?.[0]?.rating ?? null,
                                        image: bestNightPhoto,
                                    }
                                    : null,
                            })}
                        />

                        {/* Versión de escritorio con el mismo lenguaje: resumen en línea, no la historia */}
                        <div className="mt-12 space-y-8">
                            <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                                <StatBox label="Shows" value={attendedThisYear.length} />
                                <StatBox label="Artistas únicos" value={uniqueArtists} />
                                <StatBox label="Venues distintos" value={uniqueVenues} />
                                <StatBox
                                    label="Gastado"
                                    value={
                                        spentThisYear.length === 0
                                            ? formatARS(0)
                                            : spentThisYear
                                                  .map((t) =>
                                                      t.currency === 'ARS'
                                                          ? formatARS(t.total)
                                                          : `${new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(t.total)} ${t.currency}`
                                                  )
                                                  .join(' · ')
                                    }
                                />
                            </section>

                            {topArtistsThisYear.length > 0 && (
                                <section>
                                    <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-5">Tus artistas del año</h2>
                                    <ol className="space-y-3">
                                        {topArtistsThisYear.map(([name, count], i) => (
                                            <li key={name} className="flex items-center gap-4">
                                                <span className="font-figure text-xl text-ritual-gray-text w-6 shrink-0">{i + 1}</span>
                                                <p className="flex-1 font-dense font-extrabold text-ritual-bone truncate">{name}</p>
                                                <span className="font-label text-xs text-ritual-gray-text shrink-0">{count} show{count !== 1 ? 's' : ''}</span>
                                            </li>
                                        ))}
                                    </ol>
                                </section>
                            )}

                            {topVenuesThisYear.length > 0 && (
                                <section>
                                    <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-5">Tus sedes del año</h2>
                                    <ol className="space-y-3">
                                        {topVenuesThisYear.map(([name, count], i) => (
                                            <li key={name} className="flex items-center gap-4">
                                                <span className="font-figure text-xl text-ritual-gray-text w-6 shrink-0">{i + 1}</span>
                                                <p className="flex-1 font-dense font-extrabold text-ritual-bone truncate">{name}</p>
                                                <span className="font-label text-xs text-ritual-gray-text shrink-0">{count}×</span>
                                            </li>
                                        ))}
                                    </ol>
                                </section>
                            )}

                            <section>
                                <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-5">Todos los shows de {selectedYear}</h2>
                                <ul className="divide-y divide-ritual-border-subtle">
                                    {attendedThisYear.map((ev) => {
                                        const date = new Date(ev.date)
                                        const artists = ev.lineups?.map((l) => l.artists.name) ?? []
                                        return (
                                            <li key={ev.id}>
                                                <Link href={routes.events.detail(ev.id)} className="flex items-center gap-4 py-3">
                                                    <div className="w-10 shrink-0 text-center">
                                                        <p className="font-label text-ritual-micro font-bold text-ritual-gray-text uppercase">{formatDate(date, { month: 'short' })}</p>
                                                        <p className="font-display text-lg text-ritual-bone leading-none">{date.getDate()}</p>
                                                    </div>
                                                    <p className="flex-1 font-dense font-extrabold text-ritual-bone truncate text-sm">{ev.name || artists[0] || 'Recital'}</p>
                                                </Link>
                                            </li>
                                        )
                                    })}
                                </ul>
                            </section>
                        </div>
                    </>
                )}
            </div>
        </main>
    )
}

function StatBox({ label, value }: { label: string; value: string | number }) {
    return (
        <div className="border border-ritual-border bg-ritual-surface p-4">
            <p className="font-display text-2xl text-ritual-bone truncate">{value}</p>
            <p className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text mt-1">{label}</p>
        </div>
    )
}
