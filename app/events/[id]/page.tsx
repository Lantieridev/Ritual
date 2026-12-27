import { notFound } from 'next/navigation'
import Link from 'next/link'
import { FallbackImage } from '@/src/domains/demo/FallbackImage'
import { DemoPhotoStrip } from '@/src/domains/events/components/DemoPhotoStrip'
import type { Metadata } from 'next'
import { canEditEvent, findEventById, getAttendanceForEvent, getEventPhotos } from '@/src/domains/events/service'
import { groupLineupForDisplay } from '@/src/domains/events/lineup-b2b'
import { getViewer } from '@/src/core/auth/session'
import { isDemoAccount } from '@/src/core/auth/demo-flag'
import { routes } from '@/src/core/lib/routes'
import { isPastEvent } from '@/src/core/lib/dates'
import { formatDate } from '@/src/core/lib/utils'
import { safeHref } from '@/src/core/lib/validation'
import { LinkButton } from '@/src/core/components/ui'
import { DeleteEventAction, EventWeather, EventChat } from '@/src/domains/events/components'
import { EventExpensesPanel } from '@/src/domains/expenses/components'
import type { ExpenseWithSplits } from '@/src/domains/expenses/components'
import { AttendanceStatusButtons } from '@/src/domains/events/components/AttendanceStatusButtons'
import { TicketWalletCard } from '@/src/domains/events/components/TicketWalletCard'
import { getTicketPass } from '@/src/domains/events/ticket-actions'
import { parseVenueCoords } from '@/src/domains/events/location-checkin'
import { RatingAndReviewForm } from '@/src/domains/events/components/RatingAndReviewForm'
import { CompanionsSection } from '@/src/domains/events/components/CompanionsSection'
import { getCompanionsForAttendance } from '@/src/domains/events/companions-data'
import { PhotoGallery } from '@/src/domains/events/components/PhotoGallery'
import { searchSpotifyArtist, getBestSpotifyImage, isSpotifyConfigured } from '@/src/core/lib/spotify'
import { generateEventJsonLd } from '@/src/domains/events/jsonld'
import { buildShowShareMessage } from '@/src/domains/events/share'
import { ShareShowButton } from '@/src/domains/events/components/ShareShowButton'
import { SyncToCalendarButton } from '@/src/domains/google-calendar/components/SyncToCalendarButton'
import { getGoogleCalendarStatus } from '@/src/domains/google-calendar/service'
import { getAppBaseUrl } from '@/src/core/lib/app-url'
import { getEventWeather } from '@/src/domains/weather/weather-service'
import { getClient } from '@/src/graphql/client'
import { getDemoArtwork, isDemoId } from '@/src/domains/demo/data'
import { Poster, dateLines } from '@/src/core/components/ui/Poster'
import { PhotoCredit } from '@/src/core/components/ui/PhotoCredit'
import { pickHeroPicture } from '@/src/domains/events/hero-picture'
import { getEventDiscoverySources } from '@/src/domains/events/discovery/event-source'
import { createClient } from '@/src/core/lib/supabase/server'
import { getServerDictionary } from '@/src/core/i18n/server'
import { buildVenueDirectionsUrl } from '@/src/domains/venues/directions'
import { getArtistImage } from '@/src/core/lib/artist-image'
import { gql } from 'urql'
import {
  getEventShowModeState,
  setChecklistItemChecked,
  addEventChecklistItem,
  removeEventChecklistItem,
} from '@/src/domains/showmode/service'
import { buildMemoryCard } from '@/src/domains/showmode/memory-card'
import {
  ShowModeBanner,
  PreShowChecklist,
  PendingShowPrompt,
  MemoryCard,
} from '@/src/domains/showmode/components'

const EventDetailPageQuery = gql`
  query EventDetailPage($eventId: ID!) {
    expenses(eventId: $eventId) {
      id amount category note date eventId userId ownerUsername
      splits { userId username }
    }
    estimateSpendForEvent(eventId: $eventId) {
      averageTotal
      eventsConsidered
    }
  }
`

interface EventDetailPageProps {
  params: Promise<{ id: string }>
  searchParams?: Promise<{ partial?: string }>
}

export async function generateMetadata({ params }: EventDetailPageProps): Promise<Metadata> {
  const { id } = await params
  const event = await findEventById(id)
  if (!event) return { title: 'Recital no encontrado | RITUAL' }
  const mainArtist = event.lineups?.[0]?.artists?.name
  const title = event.name || mainArtist || 'Recital'
  const venueLabel = event.venues
    ? [event.venues.name, event.venues.city].filter(Boolean).join(', ')
    : 'Sede por confirmar'
  const description = `${title} — ${formatDate(event.date)} · ${venueLabel}`

  let heroImage: string | undefined = undefined
  if (mainArtist && !isDemoId(id) && isSpotifyConfigured()) {
    const { artist: spotifyArtist } = await searchSpotifyArtist(mainArtist)
    heroImage = spotifyArtist ? (getBestSpotifyImage(spotifyArtist.images) ?? undefined) : undefined
  }

  return {
    title: `${title} | RITUAL`,
    description,
    ...(isDemoId(id) ? { robots: { index: false } } : {}),
    openGraph: {
      title: `${title} | RITUAL`,
      description,
      type: 'website',
      ...(heroImage ? { images: [{ url: heroImage }] } : {}),
    },
  }
}

export default async function EventDetailPage({ params, searchParams }: EventDetailPageProps) {
  const { id } = await params
  const resolvedSearchParams = searchParams ? await searchParams : {}
  const partialParts = (resolvedSearchParams.partial ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter((part): part is 'attendance' | 'memory' | 'expense' =>
      part === 'attendance' || part === 'memory' || part === 'expense'
    )
  const partialLabels: Record<'attendance' | 'memory' | 'expense', string> = {
    attendance: 'asistencia',
    memory: 'puntaje/reseña',
    expense: 'gasto',
  }
  const uniquePartialLabels = Array.from(new Set(partialParts.map((part) => partialLabels[part])))
  const viewer = await getViewer()
  if (viewer.kind === 'unavailable') {
    throw new Error('No pudimos validar tu sesión. Revisá tu conexión e intentá de nuevo.')
  }
  const userId = viewer.userId
  const isDemoUser = viewer.kind === 'authenticated' && isDemoAccount(viewer.user)
  const gcalConnected = userId && !isDemoUser ? await getGoogleCalendarStatus() : false
  const [event, attendance, photos] = await Promise.all([
    findEventById(id),
    getAttendanceForEvent(id),
    getEventPhotos(id),
  ])

  if (!event) notFound()
  const isDemo = isDemoId(event.id)
  const shareUrl = `${getAppBaseUrl()}${routes.events.detail(event.id)}`
  const mainArtist = event.lineups?.[0]?.artists
  // These four reads are independent of each other: run them together instead of one after another.
  const [canEdit, { data }, artistImage, weather, { dict }, ticketPass] = await Promise.all([
    isDemo ? Promise.resolve(false) : canEditEvent(event.id),
    getClient().query(EventDetailPageQuery, { eventId: id }).toPromise(),
    !isDemo && mainArtist ? getArtistImage(mainArtist.name) : Promise.resolve({ image: null, source: null }),
    // Clima exacto del show (issue #8); getEventWeather nunca lanza.
    getEventWeather({ date: event.date }, event.venues),
    getServerDictionary(),
    !isDemo && attendance?.has_ticket ? getTicketPass(event.id) : Promise.resolve(null),
  ])
  const directionsUrl = buildVenueDirectionsUrl(event.venues)
  // GraphQL responde en camelCase (userId, eventId); EventExpensesPanel y
  // computeDebts esperan el shape de la fila de Postgres (user_id, event_id)
  // -sin este mapeo esos campos quedan undefined y "es mío"/las deudas
  // se rompen en silencio en cuanto la página se recarga de verdad
  // (bug real, encontrado probando issue #58 en vivo).
  const expenses: ExpenseWithSplits[] = (data?.expenses ?? []).map(
    (e: {
      id: string
      amount: number
      category: string
      note: string | null
      date: string
      eventId: string | null
      userId: string
      ownerUsername: string | null
      splits: { userId: string; username: string | null }[]
    }) => ({
      id: e.id,
      amount: e.amount,
      category: e.category,
      note: e.note,
      date: e.date,
      event_id: e.eventId,
      user_id: e.userId,
      ownerUsername: e.ownerUsername,
      splits: e.splits.map((s) => ({ user_id: s.userId, username: s.username })),
    })
  )
  const spendEstimate = data?.estimateSpendForEvent ?? null

  const artistCredit = mainArtist?.image_credit
    ? {
        label: mainArtist.image_credit,
        href: mainArtist.image_source_url ?? null,
        license: mainArtist.image_license ?? null,
      }
    : null
  const hero = isDemo
    ? { src: getDemoArtwork(mainArtist?.name), credit: artistCredit }
    : pickHeroPicture(
        photos,
        userId,
        artistImage,
      )
  const heroCredit = !isDemo && artistCredit && !hero.credit ? artistCredit : hero.credit
  const heroImage = hero.src

  const venueLabel = event.venues
    ? [event.venues.name, event.venues.city].filter(Boolean).join(', ')
    : 'Sede por confirmar'

  const dateObj = new Date(event.date)
  const dateLabel = formatDate(dateObj, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const isPast = isPastEvent(event.date)

  // Se degrada solo si la sede no tiene lat/lng cargado o Open-Meteo no responde.
  const hasVenueCoords = event.venues?.lat != null && event.venues?.lng != null

  const review = attendance?.review?.trim() || null
  const reviewVariant = !review ? 'none' : review.length > 220 ? 'long' : 'short'
  // Sample shows never happened: nothing about them goes to search engines.
  const jsonLd = isDemo ? null : generateEventJsonLd(event)
  const expensesDefaultDate = String(event.date).slice(0, 10)
  const discoverySources = isDemo
    ? []
    : await getEventDiscoverySources(await createClient(), event.id)

  // Modo recital activo — issue #9. La ventana se resuelve contra el rango
  // real del show (el festival completo si el evento es un día de uno) y con
  // la configuración del usuario. Recibe la asistencia y los gastos ya
  // cargados arriba en vez de volver a pedirlos.
  const showMode = await getEventShowModeState(event, userId, {
    attendanceStatus: attendance?.status ?? null,
    expenseCount: expenses.length,
    rating: attendance?.rating ?? null,
    review: attendance?.review ?? null,
  })
  const showsChecklist =
    userId !== null && (showMode.window.phase === 'before' || showMode.window.phase === 'during')
  // La tarjeta recuerdo tiene sentido recién con el show pasado y confirmado:
  // antes de eso no hay nada que recordar. Se ofrece incluso con pendientes
  // (avisando cuáles), en vez de esconderla hasta que esté todo perfecto.
  const showsMemoryCard = userId !== null && isPast && attendance?.status === 'went'
  const memoryCard = showsMemoryCard
    ? buildMemoryCard({
        event,
        expenses,
        rating: attendance?.rating ?? null,
        review: attendance?.review ?? null,
        weather,
      })
    : null

  return (
    <main className="min-h-screen bg-ritual-bg text-ritual-bone">
      {uniquePartialLabels.length > 0 && (
        <div
          role="alert"
          className="border-b border-ritual-red/40 bg-ritual-red/15 px-4 py-3 text-sm text-ritual-bone"
        >
          <div className="mx-auto max-w-5xl">
            El recital se creó, pero no se pudo guardar: {uniquePartialLabels.join(', ')}. Podés completarlo desde esta página.
          </div>
        </div>
      )}
      {jsonLd && (
        <script
          type="application/ld+json"
          // JSON.stringify doesn't escape "<" — a stored event/artist/venue name containing
          // "</script>" would otherwise break out of this tag and inject arbitrary script.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        />
      )}
      {/* Hero */}
      <div className="relative h-72 md:h-[28rem] w-full overflow-hidden bg-ritual-panel">
        <Poster lines={dateLines(event.date)} seed={mainArtist?.name ?? event.id} backdrop />
        {heroImage ? (
          <div className="absolute inset-0 ritual-photo">
            <FallbackImage src={heroImage} alt={mainArtist?.name ?? 'Artista'} fill className={isDemo ? 'object-cover object-center' : 'object-cover object-top'} priority sizes="100vw" />
          </div>
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-ritual-bg via-ritual-bg/60 to-transparent" />

        <div className="absolute top-0 left-0 right-0 flex items-center justify-between p-6">
          <Link
            href={routes.home}
            className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-light-3 hover:text-ritual-bone transition-colors bg-ritual-bg/40 backdrop-blur-sm px-3 py-1.5"
          >
            ← Volver
          </Link>
          <div className="flex items-center gap-2">
            {!isDemo && (
              <ShareShowButton
                title={mainArtist?.name ?? event.name ?? 'Recital'}
                url={shareUrl}
                message={buildShowShareMessage(event, shareUrl)}
              />
            )}
            {!isDemo && userId && !isDemoUser && (
              <SyncToCalendarButton eventId={event.id} isConnected={gcalConnected} />
            )}
            {canEdit && (
              <LinkButton href={routes.events.edit(event.id)} variant="secondary" className="px-4 py-1.5 bg-ritual-bg/40 backdrop-blur-sm">
                Editar
              </LinkButton>
            )}
          </div>
        </div>

        <PhotoCredit credit={heroCredit} className="absolute right-3 bottom-3 z-10" />

        <div className="absolute bottom-0 left-0 right-0 pb-6 md:pb-10">
          <div className="max-w-3xl mx-auto px-6 md:px-8">
            <p className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-light-2 mb-1">{dateLabel}</p>
            <h1 className="font-display text-4xl md:text-7xl leading-[0.9] uppercase text-ritual-bone">
              {event.name || mainArtist?.name || 'Recital'}
            </h1>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-6 md:px-8 py-10 space-y-10">
        {isDemo && (
          <p className="font-body italic text-sm text-ritual-gray-text">
            Show de muestra: ni la fecha ni la reseña son reales.
          </p>
        )}

        {discoverySources.length > 0 && (
          <p className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text">
            {dict.discoverySource.label}:{' '}
            {discoverySources.map((src, idx) => {
              const label =
                src.source === 'linktree'
                  ? dict.discoverySource.linktree
                  : src.source === 'official_website'
                    ? dict.discoverySource.officialWebsite
                    : dict.discoverySource.externalSource
              const href = safeHref(src.sourceUrl)
              return (
                <span key={src.sourceUrl}>
                  {idx > 0 ? ' · ' : ''}
                  {href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline hover:text-ritual-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-ritual-bone"
                    >
                      {label}
                    </a>
                  ) : (
                    label
                  )}
                </span>
              )
            })}
          </p>
        )}

        {/* Modo recital activo — issue #9. Solo aparece dentro de la ventana. */}
        {userId && <ShowModeBanner window={showMode.window} phaseLabel={showMode.phaseLabel} />}

        {/* Recordatorio post-show, todo junto en un solo aviso in-app — issue #9 */}
        {userId && showMode.window.phase === 'after' && (
          <PendingShowPrompt pending={showMode.pending} />
        )}

        {/* Banda de asistencia */}
        <section>
          <p className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-3">
            {isPast ? '¿Fuiste?' : '¿Vas a ir?'}
          </p>
          {isDemo ? (
            <p className="font-body text-sm text-ritual-gray-text">
              {attendance?.status === 'went'
                ? 'Este show figura como «Fui» en la cuenta de muestra.'
                : attendance?.status === 'going'
                  ? 'Figura como «Voy» en la cuenta de muestra.'
                  : attendance?.status === 'interested'
                    ? 'Figura como «Me interesa» en la cuenta de muestra.'
                    : attendance?.status === 'missed'
                      ? 'No fuiste a este show.'
                      : 'Sin marcar en la cuenta de muestra.'}{' '}
              <Link href={routes.signup} className="text-ritual-red-hover underline underline-offset-4">
                Creá tu cuenta para marcar los tuyos.
              </Link>
            </p>
          ) : (
            <AttendanceStatusButtons
              eventId={event.id}
              currentStatus={attendance?.status ?? null}
              eventDate={event.date}
              hasTicket={attendance?.has_ticket ?? false}
              ticketStatus={attendance?.ticket_status}
              onSaleAt={attendance?.on_sale_at ?? null}
              zone={attendance?.zone ?? null}
              venueCoords={parseVenueCoords(event.venues)}
            />
          )}
          {!isDemo && !isPast && attendance?.has_ticket && (
            <TicketWalletCard
              eventId={event.id}
              eventName={event.name || mainArtist?.name || 'Recital'}
              eventDate={formatDate(event.date)}
              venueName={event.venues?.name ?? null}
              zone={attendance.zone ?? null}
              initialTicket={ticketPass}
            />
          )}
        </section>

        {/* Entradas — link manual a la venta de entradas, no hay búsqueda automática, ver issue #19 */}
        {!isPast && safeHref(event.ticket_url) && (
          <section>
            <a
              href={safeHref(event.ticket_url)!}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center font-label text-ritual-micro tracking-[0.14em] uppercase bg-ritual-red text-ritual-bone hover:bg-ritual-red-hover transition-colors px-6 py-3"
            >
              Comprar entradas →
            </a>
          </section>
        )}

        {/* Agregar a cualquier calendario (.ics, sin OAuth) */}
        {!isPast && !isDemo && (
          <section>
            <a
              href={routes.events.calendar(event.id)}
              download
              className="inline-flex items-center justify-center font-label text-ritual-micro tracking-[0.14em] uppercase border border-ritual-border-subtle text-ritual-bone hover:border-ritual-bone transition-colors px-6 py-3"
            >
              Agregar al calendario
            </a>
          </section>
        )}

        {/* Info */}
        <section className="grid sm:grid-cols-2 gap-6 border-t border-ritual-border-subtle pt-8">
          <div>
            <p className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-1">Sede</p>
            <p className="font-subtitle font-black text-xl uppercase text-ritual-bone">{venueLabel}</p>
            {event.venues?.country && <p className="font-body text-sm text-ritual-gray-text mt-0.5">{event.venues.country}</p>}
            {directionsUrl && (
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text hover:text-ritual-bone underline underline-offset-4 mt-2 transition-colors"
              >
                {dict.eventDetail.directions}
              </a>
            )}
          </div>
          <div>
            <p className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-1">Fecha</p>
            <p className="font-subtitle font-black text-xl uppercase text-ritual-bone">{dateLabel}</p>
          </div>
        </section>

        {/* Clima exacto del show — ver issue #8 */}
        {/* El clima sale de una API en vivo: para un show de muestra no tiene sentido. */}
        {!isDemo && <EventWeather weather={weather} hasVenueCoords={hasVenueCoords} isPast={isPast} />}

        {/* Checklist pre-show — issue #9, solo mientras la ventana previa está abierta */}
        {showsChecklist && (
          <section className="border-t border-ritual-border-subtle pt-8">
            <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-4">
              Antes de salir
            </h2>
            <PreShowChecklist
              eventId={event.id}
              initialItems={showMode.checklist}
              setChecked={setChecklistItemChecked}
              addItem={addEventChecklistItem}
              removeItem={removeEventChecklistItem}
            />
          </section>
        )}

        {/* Lineup — quién tocó */}
        {event.lineups && event.lineups.length > 0 && (
          <section className="border-t border-ritual-border-subtle pt-8">
            <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-4">Quién tocó</h2>
            <ul className="flex flex-wrap gap-2">
              {groupLineupForDisplay(event.lineups).map((group) => (
                <li key={group.artists.map((a) => a.id).join('-')}>
                  <span
                    className={`inline-flex items-center gap-2 border font-dense font-extrabold px-4 py-2 text-sm ${
                      group.artists.length > 1
                        ? 'bg-ritual-red-hover/10 border-ritual-red-hover/50 text-ritual-bone'
                        : 'bg-ritual-surface border-ritual-border text-ritual-gray-light-3'
                    }`}
                  >
                    {group.artists.length > 1
                      ? group.artists.map((a) => a.name).join(' B2B ')
                      : group.artists[0].name}
                    {group.artists.length === 1 && group.artists[0].genre && (
                      <span className="font-label text-ritual-gray-text font-normal text-xs">{group.artists[0].genre}</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* El recorte — reseña */}
        {reviewVariant !== 'none' && (
          <section className="border-t border-ritual-border-subtle pt-8">
            <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-4">Tu reseña</h2>
            <div
              className="bg-ritual-paper text-ritual-paper-ink border-l-[3px] border-ritual-paper-red px-6 py-6 md:px-8 md:py-8"
              style={{ clipPath: 'polygon(0 0, 100% 0, 100% 97%, 98% 100%, 94% 97%, 90% 100%, 86% 97%, 82% 100%, 78% 97%, 74% 100%, 70% 97%, 66% 100%, 62% 97%, 58% 100%, 54% 97%, 50% 100%, 46% 97%, 42% 100%, 38% 97%, 34% 100%, 30% 97%, 26% 100%, 22% 97%, 18% 100%, 14% 97%, 10% 100%, 6% 97%, 2% 100%, 0 97%)' }}
            >
              {reviewVariant === 'long' ? (
                <p className="font-body text-lg leading-relaxed first-letter:font-display first-letter:text-6xl first-letter:text-ritual-paper-red first-letter:float-left first-letter:mr-3 first-letter:leading-[0.8]">
                  {review}
                </p>
              ) : (
                <p className="font-body italic text-2xl leading-snug">&ldquo;{review}&rdquo;</p>
              )}
            </div>
          </section>
        )}
        {reviewVariant === 'none' && attendance?.status === 'went' && (
          <section className="border-t border-ritual-border-subtle pt-8">
            <p className="font-body italic text-ritual-gray-text">
              Todavía no escribiste nada de esta noche — no hace falta, pero si querés, ahí abajo hay lugar.
            </p>
          </section>
        )}

        {/* Fotos */}
        <section className="border-t border-ritual-border-subtle pt-8">
          <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-4">
            Fotos {photos.length > 0 && <span className="text-ritual-gray-text">({photos.length})</span>}
          </h2>
          {isDemo ? (
            photos.length > 0
              ? <DemoPhotoStrip photos={photos} />
              : <p className="font-body text-sm text-ritual-gray-text">Sin fotos en este show de muestra. Con tu cuenta subís las tuyas.</p>
          ) : (
            <PhotoGallery eventId={event.id} initialPhotos={photos} canUpload={attendance !== null} />
          )}
        </section>

        {/* La cuenta de esa noche — issue #7: resumen inline + carga rápida, sin salir de la página */}
        {userId && (
          <section className="border-t border-ritual-border-subtle pt-8">
            <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-4">La cuenta de esa noche</h2>
            <EventExpensesPanel
              eventId={event.id}
              initialExpenses={expenses}
              defaultDate={expensesDefaultDate}
              spendEstimate={spendEstimate}
              detailHref={routes.events.expenses(event.id)}
              currentUserId={userId}
            />
          </section>
        )}

        {/* Rating, reseña y notas — form, solo si fue */}
        {!isDemo && attendance?.status === 'went' && (
          <section className="border-t border-ritual-border-subtle pt-8">
            <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-4">Tu memoria del show</h2>
            {attendance?.notes && (
              <div className="mb-6 bg-ritual-surface border border-ritual-border-subtle px-4 py-3">
                <p className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text mb-2">Notas / Setlist</p>
                <pre className="font-label text-sm text-ritual-gray-text whitespace-pre-wrap leading-relaxed">{attendance.notes}</pre>
              </div>
            )}
            <RatingAndReviewForm
              eventId={event.id}
              initialRating={attendance?.rating}
              initialReview={attendance?.review}
              initialNotes={attendance?.notes}
              initialUsedEarProtection={attendance?.used_ear_protection}
              initialZone={attendance?.zone}
            />
            {attendance && userId && (
              <div className="mt-6 border-t border-ritual-border-subtle pt-6">
                <CompanionsSection
                  attendanceId={attendance.id}
                  initialCompanions={await getCompanionsForAttendance(attendance.id, userId)}
                  canEdit={true}
                />
              </div>
            )}
          </section>
        )}

        {/* Tarjeta recuerdo — issue #9. Stub de entrada digital, descargable
            como imagen. No es una función social: no se publica ni se comparte. */}
        {memoryCard && (
          <section className="border-t border-ritual-border-subtle pt-8">
            <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-4">
              Tarjeta recuerdo
            </h2>
            <MemoryCard
              card={memoryCard}
              pendingLabels={showMode.pending.map((item) => item.label)}
            />
          </section>
        )}

        {/* Coordinación entre asistentes — issue #59. Sólo con attendance
            propia en ESTE evento: RLS ya lo exige para leer/escribir, mostrar
            el thread a quien no puede usarlo sólo llevaría a un error
            confuso en vez de directamente no aparecer. */}
        {!isDemo && attendance && (
          <section className="border-t border-ritual-border-subtle pt-8">
            <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-4">
              Coordiná con quienes van
            </h2>
            <EventChat eventId={event.id} />
          </section>
        )}

        {/* Zona de peligro */}
        {!isDemo && (
          <section className="border-t border-ritual-border-subtle pt-8">
            <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-3">Acciones</h2>
            <DeleteEventAction event={event} />
          </section>
        )}
      </div>
    </main>
  )
}
