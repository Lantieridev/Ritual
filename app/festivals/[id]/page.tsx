import { notFound } from 'next/navigation'
import Link from 'next/link'
import type { Metadata } from 'next'
import { gql } from 'urql'
import { getClient } from '@/src/graphql/client'
import type { GraphQLFestival } from '@/src/core/types'
import { routes } from '@/src/core/lib/routes'
import { safeHref } from '@/src/core/lib/validation'
import { formatDate } from '@/src/core/lib/utils'
import { formatFestivalRange } from '@/src/domains/festivals/format'
import { todayDateOnly } from '@/src/core/lib/dates'
import { getCurrentUserId } from '@/src/core/auth/session'
import { isDemoId } from '@/src/domains/demo/data'
import { FestivalExpensesPanel, type FestivalExpense } from '@/src/domains/expenses/components/FestivalExpensesPanel'
import { FestivalArtistSeenToggle } from '@/src/domains/festivals/components/FestivalArtistSeenToggle'
import { FestivalAttendanceButton } from '@/src/domains/festivals/components/FestivalAttendanceButton'
import { FestivalDayAttendanceControl } from '@/src/domains/festivals/components/FestivalDayAttendanceControl'
import { FestivalPassToggle } from '@/src/domains/festivals/components/FestivalPassToggle'
import { deriveFestivalStatus } from '@/src/domains/festivals/derived-status'
import { getLineupArtistBadge } from '@/src/domains/festivals/lineup-badges'
import { getSeenArtistIds, getWishlistArtistIds } from '@/src/domains/artists/service'
import { getServerDictionary } from '@/src/core/i18n/server'
import type { AttendanceStatus } from '@/src/domains/events/attendance-actions'
import { generateFestivalJsonLd } from '@/src/core/seo/jsonld'
import { getAppBaseUrl } from '@/src/core/lib/app-url'

const FestivalDetailQuery = gql`
  query FestivalDetail($id: ID!) {
    festival(id: $id) {
      id
      name
      edition
      startDate
      endDate
      city
      country
      website
      notes
      ticketMode
      festivalEvents {
        id
        dayLabel
        event {
          id
          name
          date
          lineups { artist { id name } stage startTime }
          attendance { status hasTicket zone }
        }
      }
      festivalAttendance { status hasPass rating review }
      seenArtistIds
    }
    festivalExpenses(festivalId: $id) { id amount category note date }
  }
`

type FestivalDayAttendance = {
    status: AttendanceStatus
    hasTicket: boolean
    zone?: string | null
}

type FestivalDetailData = GraphQLFestival & {
    ticketMode?: 'pass' | 'day' | 'both' | null
    festivalAttendance?: Array<{
        status?: string | null
        hasPass?: boolean
        rating?: number | null
        review?: string | null
    }>
    festivalEvents?: Array<{
        id: string
        dayLabel?: string | null
        event?: {
            id: string
            name?: string | null
            date: string
            lineups?: Array<{ artist: { id: string; name: string }; stage?: string | null; startTime?: string | null }>
            attendance?: FestivalDayAttendance[]
        } | null
    }>
}

interface FestivalDetail {
    festival: FestivalDetailData | null
    expenses: FestivalExpense[]
}

async function fetchFestivalDetail(id: string): Promise<FestivalDetail> {
    const { data } = await getClient().query<{ festival: FestivalDetailData | null; festivalExpenses?: FestivalExpense[] | null }>(
        FestivalDetailQuery,
        { id }
    ).toPromise()
    return { festival: data?.festival ?? null, expenses: data?.festivalExpenses ?? [] }
}

async function fetchFestival(id: string): Promise<GraphQLFestival | null> {
    return (await fetchFestivalDetail(id)).festival
}

interface FestivalDetailPageProps {
    params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: FestivalDetailPageProps): Promise<Metadata> {
    const { id } = await params
    const festival = await fetchFestival(id)
    if (!festival) return { title: 'Festival no encontrado | RITUAL' }
    return {
        title: `${festival.name} | RITUAL`,
        description: `${festival.name}${festival.edition ? ` ${festival.edition}` : ''} en RITUAL.`,
    }
}

export default async function FestivalDetailPage({ params }: FestivalDetailPageProps) {
    const { id } = await params
    const [{ festival, expenses }, userId, { dict }] = await Promise.all([
        fetchFestivalDetail(id),
        getCurrentUserId(),
        getServerDictionary(),
    ])
    if (!festival) notFound()

    const isSignedIn = Boolean(userId)
    const [attendedSeenList, wishlistList] = isSignedIn
        ? await Promise.all([getSeenArtistIds(), getWishlistArtistIds()])
        : [[], []]
    const attendedSeenIds = new Set(attendedSeenList)
    const wishlistArtistIds = new Set(wishlistList)

    const isDemo = isDemoId(festival.id)
    const attendance = festival.festivalAttendance?.[0]
    const ticketMode = festival.ticketMode ?? 'day'
    const hasPass = Boolean(attendance?.hasPass)
    const location = [festival.city, festival.country].filter(Boolean).join(', ')

    const eventsByDay = [...(festival.festivalEvents ?? [])].sort((a, b) => {
        const dateA = new Date(a.event?.date ?? '').getTime()
        const dateB = new Date(b.event?.date ?? '').getTime()
        return dateA - dateB
    })

    const derivedStatus = deriveFestivalStatus(
        eventsByDay.map((fe) => ({
            status: fe.event?.attendance?.[0]?.status ?? null,
            hasTicket: fe.event?.attendance?.[0]?.hasTicket ?? false,
        })),
        attendance?.status
    )

    const allArtists = new Set(
        eventsByDay.flatMap((fe) => fe.event?.lineups?.map((l) => l.artist.name) ?? [])
    )

    const seenIds = new Set(festival.seenArtistIds ?? [])
    const canMark = Boolean(userId) && !isDemo

    const today = todayDateOnly()
    const todayIndex = eventsByDay.findIndex((fe) => fe.event?.date?.slice(0, 10) === today)
    const isRunningToday = todayIndex !== -1

    return (
        <main className="min-h-screen bg-ritual-bg text-ritual-bone">
            {!isDemo && (
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{
                        __html: JSON.stringify(generateFestivalJsonLd(festival, getAppBaseUrl())),
                    }}
                />
            )}
            {/* Hero */}
            <div className="relative bg-ritual-panel border-b border-ritual-border-subtle">
                <div className="max-w-3xl mx-auto px-6 md:px-8 py-14">
                    <Link
                        href={routes.festivals.list}
                        className="inline-flex items-center gap-2 font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text hover:text-ritual-gray-text transition-colors mb-8"
                    >
                        ← Festivales
                    </Link>

                    <div className="flex flex-col sm:flex-row sm:items-start gap-6">
                        <div className="flex-1 min-w-0">
                            {isRunningToday && (
                                <p className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-red-hover mb-2">
                                    Día {todayIndex + 1} de {Math.max(1, eventsByDay.length)} · en curso
                                </p>
                            )}
                            <div className="flex items-center gap-3 flex-wrap mb-2">
                                {festival.edition && (
                                    <span className="font-label text-ritual-micro uppercase tracking-[0.1em] text-ritual-gray-text border border-ritual-border px-2.5 py-0.5">
                                        {festival.edition}
                                    </span>
                                )}
                            </div>
                            <h1 className="font-display text-5xl md:text-7xl leading-[0.85] uppercase text-ritual-bone mb-3">
                                {festival.name}
                            </h1>
                            <div className="flex flex-wrap gap-4 font-label text-xs text-ritual-gray-text">
                                <span>
                                    {formatFestivalRange(festival.startDate, festival.endDate)}
                                </span>
                                {location && <span>{location}</span>}
                                {allArtists.size > 0 && <span>{allArtists.size} artistas</span>}
                            </div>
                        </div>

                        {userId ? (
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <FestivalAttendanceButton
                                    festivalId={festival.id}
                                    initialStatus={attendance?.status as 'interested' | 'going' | 'went' | undefined}
                                    derivedStatus={derivedStatus}
                                    hasDays={eventsByDay.length > 0}
                                />
                                {canMark && (ticketMode === 'pass' || ticketMode === 'both') && (
                                    <FestivalPassToggle
                                        festivalId={festival.id}
                                        initialHasPass={hasPass}
                                    />
                                )}
                            </div>
                        ) : (
                            <Link
                                href={isDemo ? routes.signup : routes.login}
                                className="shrink-0 font-label text-ritual-micro tracking-[0.1em] uppercase border border-ritual-border text-ritual-gray-text hover:text-ritual-bone hover:border-ritual-border-2 px-3 py-2 transition-colors"
                            >
                                {isDemo ? 'Creá tu cuenta para marcarlo' : 'Ingresá para marcarlo'}
                            </Link>
                        )}
                    </div>
                </div>
            </div>

            {/* Contenido */}
            <div className="max-w-3xl mx-auto px-6 md:px-8 py-10 space-y-10">
                <div className={`grid gap-4 ${attendance?.rating ? 'grid-cols-3' : 'grid-cols-2'}`}>
                    {[
                        { label: eventsByDay.length === 1 ? 'Día' : 'Días', value: Math.max(1, eventsByDay.length) },
                        { label: 'Artistas', value: allArtists.size },
                        ...(attendance?.rating ? [{ label: 'Tu puntaje', value: `${attendance.rating}/5` }] : []),
                    ].map(({ label, value }) => (
                        <div key={label} className="border border-ritual-border bg-ritual-surface p-4 text-center">
                            <p className="font-display text-2xl text-ritual-bone tabular-nums">{value}</p>
                            <p className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text mt-1">{label}</p>
                        </div>
                    ))}
                </div>

                {festival.notes && (
                    <section>
                        <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-3">Notas</h2>
                        <p className="font-body text-sm text-ritual-gray-light-3 leading-relaxed whitespace-pre-wrap">{festival.notes}</p>
                    </section>
                )}

                {attendance?.review && (
                    <section className="border-l-[3px] border-ritual-red pl-6">
                        <p className="font-body italic text-xl text-ritual-bone leading-snug">&ldquo;{attendance.review}&rdquo;</p>
                    </section>
                )}

                {eventsByDay.length > 0 && (
                    <section>
                        <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-5">Días del festival</h2>
                        <div className="space-y-4">
                            {eventsByDay.map((fe, i) => {
                                const ev = fe.event
                                if (!ev) return null
                                const date = new Date(ev.date)
                                const lineup = [...(ev.lineups ?? [])].sort((a, b) => (a.startTime ?? '').localeCompare(b.startTime ?? ''))
                                const dayAttendance = ev.attendance?.[0]
                                const isToday = i === todayIndex

                                return (
                                    <div key={fe.id} className={`border p-5 ${isToday ? 'border-ritual-red' : 'border-ritual-border'} bg-ritual-surface`}>
                                        {canMark && (
                                            <div className="mb-3">
                                                <FestivalDayAttendanceControl
                                                    eventId={ev.id}
                                                    eventDate={ev.date}
                                                    initialStatus={dayAttendance?.status ?? null}
                                                    initialHasTicket={dayAttendance?.hasTicket ?? false}
                                                    ticketMode={ticketMode}
                                                    hasPass={hasPass}
                                                />
                                            </div>
                                        )}
                                        <div className="flex items-start justify-between gap-4 mb-2">
                                            <div>
                                                {fe.dayLabel && (
                                                    <p className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text mb-1">{fe.dayLabel}</p>
                                                )}
                                                <p className="font-subtitle font-black uppercase text-ritual-bone">
                                                    {formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}
                                                </p>
                                            </div>
                                            <Link
                                                href={routes.events.detail(ev.id)}
                                                className="shrink-0 font-label text-ritual-micro tracking-[0.1em] uppercase border border-ritual-border text-ritual-gray-text hover:text-ritual-bone hover:border-ritual-border-2 px-3 py-1.5 transition-colors"
                                            >
                                                Ver día →
                                            </Link>
                                        </div>
                                        {lineup.length > 0 && (
                                            <ul className="mt-3 space-y-1">
                                                {lineup.map((l, li) => {
                                                    const badge = getLineupArtistBadge({
                                                        artistId: l.artist.id,
                                                        seenArtistIds: attendedSeenIds,
                                                        wishlistArtistIds,
                                                        isSignedIn,
                                                    })
                                                    return (
                                                    <li key={li} className="flex items-center justify-between font-label text-xs text-ritual-gray-text">
                                                        <span className="flex items-center gap-2">
                                                            <span>{l.artist.name}{l.stage && <span className="text-ritual-gray-text"> · {l.stage}</span>}</span>
                                                            {badge === 'seen' && (
                                                                <span className="border border-ritual-border px-1.5 py-0.5 text-[11px] uppercase tracking-[0.1em] text-ritual-bone">
                                                                    {dict.festivals.lineup.badgeSeen}
                                                                </span>
                                                            )}
                                                            {badge === 'wishlist' && (
                                                                <span className="border border-ritual-red/50 px-1.5 py-0.5 text-[11px] uppercase tracking-[0.1em] text-ritual-red">
                                                                    {dict.festivals.lineup.badgeWishlist}
                                                                </span>
                                                            )}
                                                        </span>
                                                        <span className="flex items-center gap-3">
                                                            {l.startTime && <span className="text-ritual-gray-text">{l.startTime}</span>}
                                                            {canMark && (
                                                                <FestivalArtistSeenToggle
                                                                    festivalId={festival.id}
                                                                    artistId={l.artist.id}
                                                                    artistName={l.artist.name}
                                                                    initialSeen={seenIds.has(l.artist.id)}
                                                                />
                                                            )}
                                                        </span>
                                                    </li>
                                                    )
                                                })}
                                            </ul>
                                        )}
                                    </div>
                                )
                            })}
                        </div>
                    </section>
                )}

                {canMark && (
                    <FestivalExpensesPanel
                        festivalId={festival.id}
                        defaultDate={(festival.startDate ?? todayDateOnly()).slice(0, 10)}
                        initialExpenses={expenses}
                    />
                )}

                {safeHref(festival.website) && (
                    <section className="border-t border-ritual-border-subtle pt-6">
                        <a
                            href={safeHref(festival.website)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 font-label text-xs text-ritual-gray-text hover:text-ritual-bone transition-colors"
                        >
                            Sitio oficial del festival →
                        </a>
                    </section>
                )}
            </div>
        </main>
    )
}
