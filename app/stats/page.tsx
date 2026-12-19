import type { Metadata } from 'next'
import Link from 'next/link'
import { getStats } from '@/src/domains/stats/service'
import { computeAchievements } from '@/src/domains/stats/achievements'
import { AchievementsSection } from '@/src/domains/stats/components/AchievementsSection'
import { buildYearBars, describeScope, wrappedYearFor } from '@/src/domains/stats/numbers-view'
import { routes } from '@/src/core/lib/routes'
import { formatDate } from '@/src/core/lib/utils'
import { Container } from '@/src/core/components/layout/Container'
import { StarRating } from '@/src/core/components/ui'

export const metadata: Metadata = {
    title: 'Números | RITUAL',
    description: 'Tu historial musical en números: shows, artistas, ciudades y más.',
}

/** Cuántas filas muestra cada ranking; el resto vive en el Archivo. */
const TOP_LIMIT = 5

const SECTION = 'py-10 md:py-12 border-b border-ritual-border'
const H2 = 'font-display text-[28px] md:text-[32px] leading-none text-ritual-bone'
const CARD_NUMBER = 'font-display text-[52px] md:text-[64px] leading-none text-ritual-bone tabular-nums'

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)

function InlineLink({ href, children }: { href: string; children: string }) {
    return (
        <Link href={href} className="mt-5 inline-block font-label text-[11px] tracking-[0.14em] uppercase text-ritual-gray-text hover:text-ritual-bone">
            {children} →
        </Link>
    )
}

export default async function StatsPage() {
    const stats = await getStats()
    const now = new Date()

    const hasData = stats.totalShows > 0
    const scope = describeScope(stats)
    const yearBars = buildYearBars(stats.showsByYear, stats.upcomingByYear)
    const achievements = computeAchievements(stats)
    const wrappedYear = wrappedYearFor(stats.showsByYear, now)
    const topArtist = stats.topArtists[0]
    const next = stats.nextShow

    // Issue #62: reducción de daños. Sólo se muestra con datos reales —
    // nadie contestó nunca es indistinguible de "cero" si no se lo separa.
    const earPct = stats.totalWithEarProtectionAnswer > 0
        ? Math.round((stats.earProtectionShows / stats.totalWithEarProtectionAnswer) * 100)
        : null

    const discoveryTotal = stats.artistDiscovery.firstTime + stats.artistDiscovery.repeat
    const firstTimePct = discoveryTotal > 0 ? Math.round((stats.artistDiscovery.firstTime / discoveryTotal) * 100) : null
    const repeatPct = firstTimePct !== null ? 100 - firstTimePct : null

    return (
        <main className="min-h-screen bg-ritual-bg text-ritual-bone pt-[calc(env(safe-area-inset-top)+1.5rem)] md:pt-20 pb-[var(--ritual-mobile-clearance)] md:pb-16">
            <Container>
                <header className="flex items-baseline justify-between gap-4 flex-wrap pt-6 md:pt-8 pb-6">
                    <h1 className="font-display text-5xl md:text-[56px] leading-none text-ritual-bone">Números</h1>
                    <Link
                        href={`${routes.wrapped}?year=${wrappedYear}`}
                        className="font-label text-[11px] md:text-xs tracking-[0.16em] uppercase border border-ritual-border-2 px-4 py-3 text-ritual-gray-light-3 hover:text-ritual-red-hover hover:border-ritual-red transition-colors"
                    >
                        Ver Wrapped {wrappedYear}
                    </Link>
                </header>

                {!hasData ? (
                    <div className="flex flex-col items-center gap-5 py-24 text-center">
                        <h2 className="font-display text-4xl uppercase text-ritual-bone">Todavía no hay datos</h2>
                        <p className="font-body text-sm text-ritual-gray-text">Agregá recitales para ver tus números.</p>
                        <Link href={routes.events.search} className="font-label text-ritual-micro tracking-[0.14em] uppercase bg-ritual-red text-ritual-bone px-6 py-3">
                            Buscar shows
                        </Link>
                    </div>
                ) : (
                    <>
                        {/* 2 — Titular: shows vividos + una frase, y lo que viene */}
                        <section className={`${SECTION} grid gap-8 lg:grid-cols-[2fr_1fr] lg:gap-6 lg:items-end`}>
                            <div>
                                <p
                                    className="font-display leading-[0.9] text-ritual-bone tabular-nums"
                                    style={{ fontSize: 'clamp(120px, 22vw, 200px)' }}
                                    data-testid="shows-attended"
                                >
                                    {stats.showsAttended}
                                </p>
                                <p className="font-display text-[28px] md:text-[32px] mt-2 text-ritual-bone">
                                    {plural(stats.showsAttended, 'show vivido', 'shows vividos')}
                                </p>
                                {scope.parts.length > 0 && (
                                    <p className="mt-4 text-lg md:text-xl leading-normal text-ritual-gray-light-3 max-w-[620px]">
                                        En {scope.years} {plural(scope.years, 'año', 'años')}:{' '}
                                        {scope.parts.map((p, i) => (
                                            <span key={p.label}>
                                                <b className="text-ritual-bone font-bold">{p.count} {p.label}</b>
                                                {i < scope.parts.length - 2 ? ', ' : i === scope.parts.length - 2 ? ' y ' : '.'}
                                            </span>
                                        ))}
                                    </p>
                                )}
                            </div>

                            <div className="bg-ritual-panel border border-ritual-border p-6 md:p-7">
                                <p className="font-label text-[11px] tracking-[0.2em] uppercase text-ritual-red-hover mb-4">Lo que viene</p>
                                {stats.showsGoing + stats.showsInterested === 0 ? (
                                    <>
                                        <p className="font-display text-[26px] text-ritual-bone">Nada cargado</p>
                                        <Link href={routes.events.search} className="mt-3 inline-block text-sm text-ritual-gray-text hover:text-ritual-bone">
                                            Buscar shows →
                                        </Link>
                                    </>
                                ) : (
                                    <>
                                        <p className="font-display text-[26px] md:text-[28px] leading-tight text-ritual-bone">
                                            {stats.showsGoing} {plural(stats.showsGoing, 'show con entrada', 'shows con entrada')}
                                        </p>
                                        <p className="mt-1.5 text-ritual-gray-text">
                                            y {stats.showsInterested} {plural(stats.showsInterested, 'que te interesa', 'que te interesan')}
                                        </p>
                                    </>
                                )}
                                {next && (
                                    <p className="mt-5 text-[15px] text-ritual-gray-light-3">
                                        Próximo:{' '}
                                        <Link href={routes.events.detail(next.id)} className="font-bold text-ritual-bone hover:text-ritual-red-hover">
                                            {next.name || 'Recital'}
                                        </Link>
                                        , {formatDate(next.date, { weekday: 'short', day: 'numeric', month: 'short' })}
                                        {next.venueName && ` · ${next.venueName}`}
                                    </p>
                                )}
                            </div>
                        </section>

                        {/* 3 — Tres tarjetas iguales */}
                        <section className={`${SECTION} grid gap-4 md:gap-6 md:grid-cols-3`}>
                            <div className="bg-ritual-panel p-6 md:p-7">
                                <p className={CARD_NUMBER}>{stats.averageRating !== null ? String(stats.averageRating).replace('.', ',') : '—'}</p>
                                {stats.averageRating !== null && <StarRating value={Math.round(stats.averageRating)} size="lg" className="mt-3" />}
                                <p className="mt-2 text-ritual-gray-light-3">
                                    {stats.averageRating !== null
                                        ? `puntaje promedio, de ${stats.totalRated} ${plural(stats.totalRated, 'show calificado', 'shows calificados')}`
                                        : 'Todavía no calificaste ningún show'}
                                </p>
                            </div>
                            <div className="bg-ritual-panel p-6 md:p-7">
                                <p className={CARD_NUMBER}>{topArtist && topArtist.count > 1 ? topArtist.count : '—'}</p>
                                <p className="mt-2 text-ritual-gray-light-3">
                                    {topArtist && topArtist.count > 1
                                        ? <>veces viste a <b className="text-ritual-bone">{topArtist.name}</b>, tu banda más repetida</>
                                        : 'Todavía no repetiste ninguna banda'}
                                </p>
                            </div>
                            <div className="bg-ritual-panel p-6 md:p-7">
                                <p className={CARD_NUMBER}>
                                    {earPct !== null ? `${stats.earProtectionShows} de ${stats.totalWithEarProtectionAnswer}` : '—'}
                                </p>
                                <p className="mt-2 mb-3 text-ritual-gray-light-3">
                                    {earPct !== null ? 'shows con protección auditiva' : 'Sin respuestas de protección auditiva todavía'}
                                </p>
                                {earPct !== null && (
                                    <div
                                        role="img"
                                        aria-label={`${earPct}% de los shows con protección auditiva`}
                                        className="h-1.5 bg-ritual-border"
                                    >
                                        <div className="h-1.5 bg-ritual-bone" style={{ width: `${earPct}%` }} />
                                    </div>
                                )}
                            </div>
                        </section>

                        {/* 4 — Shows por año */}
                        {yearBars.length > 0 && (
                            <section className={SECTION}>
                                <h2 className={H2}>Shows por año</h2>
                                <p className="mt-2 mb-8 text-sm text-ritual-gray-text">
                                    Lleno: shows que viviste. Contorno: shows con entrada que todavía no pasaron.
                                </p>
                                <div className="flex items-end justify-start gap-3 md:gap-12 h-[220px]">
                                    {yearBars.map((b) => (
                                        <div key={b.year} className="flex flex-col justify-end h-full flex-1 min-w-0 max-w-[160px]">
                                            <div className="flex flex-col justify-end" style={{ height: `${b.totalPct}%` }}>
                                                {b.upcoming > 0 && (
                                                    <div
                                                        className="border-2 border-dashed border-ritual-bone"
                                                        style={{ height: `${(b.upcoming / (b.attended + b.upcoming)) * 100}%` }}
                                                        aria-hidden="true"
                                                    />
                                                )}
                                                {b.attended > 0 && (
                                                    <div
                                                        className={b.isRecord ? 'bg-ritual-red' : 'bg-ritual-gray-muted'}
                                                        style={{ height: `${(b.attended / (b.attended + b.upcoming)) * 100}%` }}
                                                        aria-hidden="true"
                                                    />
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <div className="flex items-start justify-start gap-3 md:gap-12 mt-3">
                                    {yearBars.map((b) => (
                                        <p
                                            key={b.year}
                                            className={`flex-1 min-w-0 max-w-[160px] text-center font-label text-[11px] md:text-[13px] leading-snug ${b.isRecord ? 'text-ritual-red-hover' : 'text-ritual-bone'}`}
                                        >
                                            {b.year}
                                            <br />
                                            {b.upcoming > 0 ? `${b.attended} + ${b.upcoming}` : b.attended}
                                            {b.isRecord && <><br />récord</>}
                                        </p>
                                    ))}
                                </div>
                            </section>
                        )}

                        {/* 5 — Top 5 artistas | Dónde */}
                        <section className={`${SECTION} grid gap-10 md:gap-12 md:grid-cols-2`}>
                            <div>
                                <h2 className={`${H2} mb-5`}>Top {TOP_LIMIT} artistas</h2>
                                {firstTimePct !== null && repeatPct !== null && (
                                    <div className="mb-6">
                                        <div className="flex justify-between gap-4 text-sm text-ritual-gray-light-3 mb-2">
                                            <span>{firstTimePct}% primera vez ({stats.artistDiscovery.firstTime})</span>
                                            <span>{repeatPct}% repetidos ({stats.artistDiscovery.repeat})</span>
                                        </div>
                                        <div
                                            role="img"
                                            aria-label={`${firstTimePct}% primera vez, ${repeatPct}% repetidos`}
                                            className="h-1.5 bg-ritual-border flex"
                                        >
                                            <div className="h-1.5 bg-ritual-bone" style={{ width: `${firstTimePct}%` }} />
                                        </div>
                                    </div>
                                )}
                                {stats.topArtists.length > 0 ? (
                                    <ol className="text-lg">
                                        {stats.topArtists.slice(0, TOP_LIMIT).map((a) => (
                                            <li key={a.name} className="flex justify-between gap-4 py-3 border-b border-ritual-border">
                                                <span className="min-w-0 truncate">{a.name}</span>
                                                <b className="tabular-nums">{a.count}</b>
                                            </li>
                                        ))}
                                    </ol>
                                ) : (
                                    <p className="text-ritual-gray-text">Todavía no hay artistas.</p>
                                )}
                                <InlineLink href={routes.collection}>{`Ver los ${stats.uniqueArtists} en el Archivo`}</InlineLink>
                            </div>
                            <div>
                                <h2 className={`${H2} mb-5`}>Dónde</h2>
                                {stats.countries.length > 0 ? (
                                    <ul className="space-y-5">
                                        {stats.countries.map((c, i) => (
                                            <li key={c.name}>
                                                <p className={`font-display leading-none ${i === 0 ? 'text-[40px]' : 'text-[28px]'}`}>
                                                    {c.name}{' '}
                                                    <span className={`text-ritual-gray-text ${i === 0 ? 'text-2xl' : 'text-xl'}`}>{c.count}</span>
                                                </p>
                                                {c.cities.length > 0 && (
                                                    <p className="mt-1.5 text-ritual-gray-light-3">{c.cities.join(' · ')}</p>
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="text-ritual-gray-text">Sin país cargado en tus sedes todavía.</p>
                                )}
                                {stats.topCities.length > 0 && (
                                    <div className="mt-8 pt-6 border-t border-ritual-border">
                                        <p className="font-label text-[11px] tracking-[0.2em] uppercase text-ritual-gray-text mb-4">
                                            Top {TOP_LIMIT} ciudades
                                        </p>
                                        <ol className="text-base">
                                            {stats.topCities.slice(0, TOP_LIMIT).map((city) => (
                                                <li key={city.name} className="flex justify-between gap-4 py-2 border-b border-ritual-border">
                                                    <span className="min-w-0 truncate">{city.name}</span>
                                                    <b className="tabular-nums">{city.count}</b>
                                                </li>
                                            ))}
                                        </ol>
                                    </div>
                                )}
                            </div>
                        </section>

                        {/* 6 — Logros */}
                        <AchievementsSection
                            achievements={achievements}
                            sectionClassName={SECTION}
                            headingClassName={H2}
                        />

                        {/* 7 — Últimos 5 shows */}
                        {stats.recentActivity.length > 0 && (
                            <section className="pt-10 md:pt-12">
                                <h2 className={`${H2} mb-5`}>Últimos {TOP_LIMIT} shows</h2>
                                <ul>
                                    {stats.recentActivity.slice(0, TOP_LIMIT).map((ev) => {
                                        const date = new Date(ev.date)
                                        return (
                                            <li key={ev.id} className="border-b border-ritual-border">
                                                <Link href={routes.events.detail(ev.id)} className="group flex items-center gap-4 py-3.5">
                                                    <div className="w-14 shrink-0 text-center">
                                                        <p className="font-label text-ritual-micro font-bold text-ritual-gray-text uppercase">
                                                            {formatDate(date, { month: 'short' })} {date.getFullYear()}
                                                        </p>
                                                        <p className="font-display text-2xl text-ritual-bone leading-none">{date.getDate()}</p>
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="font-bold text-ritual-bone truncate group-hover:text-ritual-red-hover">{ev.name || 'Recital'}</p>
                                                        {ev.venueName && (
                                                            <p className="text-sm text-ritual-gray-text truncate">
                                                                {[ev.venueName, ev.venueCity].filter(Boolean).join(', ')}
                                                            </p>
                                                        )}
                                                    </div>
                                                    {ev.rating && <StarRating value={ev.rating} size="xs" className="shrink-0" />}
                                                </Link>
                                            </li>
                                        )
                                    })}
                                </ul>
                                <InlineLink href={routes.collection}>Ver todos en el Archivo</InlineLink>
                            </section>
                        )}
                    </>
                )}
            </Container>
        </main>
    )
}
