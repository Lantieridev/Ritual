'use client'

import { useCallback, useState, useTransition, use, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { TicketEmbed } from '@/src/core/components/ui'
import { PhotoCredit } from '@/src/core/components/ui/PhotoCredit'
import { Container } from '@/src/core/components/layout/Container'
import { MobileHeroAction } from '@/src/core/components/layout/MobileAction'
import { routes } from '@/src/core/lib/routes'
import { formatDate } from '@/src/core/lib/utils'
import { toDateOnly } from '@/src/core/lib/dates'
import { safeHref } from '@/src/core/lib/validation'
import { useMutation, gql } from 'urql'

const SetTicketMutation = gql`
  mutation SetTicket($eventId: ID!, $hasTicket: Boolean!) {
    setTicket(eventId: $eventId, hasTicket: $hasTicket) { error }
  }
`
import type { HomeHeroState } from '@/src/domains/events/home-view'
import type { EventWithAttendance } from '@/src/domains/events/service'
import type { HeroVenueDetails } from '@/src/domains/events/hero-details'
import { PhotoBackdrop } from '@/src/domains/demo/FallbackImage'
import {
  FirstTimeHero,
  GuestHero,
  HeroTag,
  HeroTicketColumn,
  InterestedOnlyHero,
  MorningAfterHero,
  PastOnlyHero,
  RecentSeenList,
  TonightMobileHero,
} from './HomeHeroStates'
import { HeroDraftTicket } from './HeroDraftTicket'
import { FeaturedHeroSlider } from '@/src/domains/events/components/FeaturedHeroSlider'
import type { EventWithRelations } from '@/src/core/types'

interface HomeHeroProps {
  state: HomeHeroState
  backgroundImage: Promise<string | null> | string | null
  /** "Lo último que viste" — sólo se muestra en el hero mobile (#82). */
  recentSeen?: EventWithAttendance[]
  /** Abre el talón ya al montar — deep link `?entrada=hoy` (#82). */
  initialOpen?: boolean
  /** Dirección y clima del hero mobile (#82/#8) — Promise-aware: `TonightMobileHero` la resuelve en su propio Suspense, nunca bloquea el resto del hero (R1-008). */
  details?: Promise<HeroVenueDetails> | HeroVenueDetails | null
  /**
   * La franja de sugerencias (issue #81), ya resuelta como `ReactNode` por
   * quien llama — nunca una Promise (JD-006): `getHomeSuggestions` hace I/O
   * server-only, así que la envuelve su propio Suspense en `app/page.tsx` y
   * acá sólo se la ubica. Sólo `GuestHero` la usa; en el resto de los
   * estados la página la renderiza aparte, después del hero.
   */
  suggestions?: ReactNode
  /** First-time hero's seed ladder (issue #81) — Promise-aware like `details`: `FirstTimeHero` resolves it in its own Suspense, never a hardcoded fallback list. */
  seeds?: Promise<{ names: string[]; note: string }>
  featuredEvents?: EventWithRelations[]
}

/**
 * El talón abierto, compartido entre el hero de escritorio y el de mobile —
 * cada uno lo envuelve con su propio posicionamiento (#82). `dateLine` ya
 * viene compuesta por quien llama porque el desktop conserva la butaca
 * hardcodeada ("Campo general") y el mobile no la muestra (Ritual no tiene
 * esa data — ver Requirement "Mobile Hero Layout").
 */
function TicketPass({
  headliner,
  venueName,
  venueLocation,
  dateLine,
  onClose,
}: {
  headliner: string
  venueName: string
  venueLocation: string
  dateLine: string
  onClose: () => void
}) {
  return (
    <div className="max-w-md border-l-[3px] border-ritual-red bg-ritual-surface/95 px-6 py-6 backdrop-blur-sm">
      <p className="font-label text-ritual-micro tracking-[0.16em] text-ritual-red-hover uppercase mb-2">Entrada válida</p>
      <p className="font-display text-4xl uppercase text-ritual-bone">{headliner}</p>
      <p className="font-subtitle font-black uppercase text-ritual-gray-light-3 mt-1">
        {venueName}{venueLocation && ` · ${venueLocation}`}
      </p>
      <p className="font-label text-ritual-micro tracking-[0.16em] text-ritual-gray-text uppercase mt-3">
        {dateLine}
      </p>
      <button
        type="button"
        onClick={onClose}
        className="font-label text-ritual-micro tracking-[0.16em] text-ritual-gray-text uppercase border border-ritual-border px-4 py-2 mt-6 min-h-[44px] md:min-h-0"
      >
        Cerrar ✕
      </button>
    </div>
  )
}

/**
 * El hero de Inicio en todos sus estados (ver buildHomeHeroState): festival
 * en curso, show hoy, cuenta regresiva, la mañana después, sólo pasado,
 * primera vez y sin sesión. Los cuatro últimos viven en HomeHeroStates.tsx.
 * El talón 3D solo entra en juego para show-today y normal: un festival no
 * tiene "una" entrada, tiene un evento por día.
 */
export function HomeHero({
  state,
  backgroundImage,
  recentSeen = [],
  initialOpen = false,
  details = null,
  suggestions,
  seeds,
  featuredEvents,
}: HomeHeroProps) {
  const resolvedBg = backgroundImage instanceof Promise ? use(backgroundImage) : backgroundImage
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [, setTicket] = useMutation(SetTicketMutation)
  const [open, setOpen] = useState(initialOpen)
  // En mobile la acción vive fija abajo y se puede tocar con la página
  // scrolleada: se vuelve al hero para que la entrada se abra a la vista.
  const openTicket = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setOpen(true)
  }, [])

  if (state.kind === 'festival') {
    return (
      <section className="relative min-h-screen snap-start flex flex-col justify-center px-6 md:px-10 pt-16 overflow-hidden bg-ritual-panel">
        <p className="font-label text-ritual-micro tracking-[0.32em] text-ritual-red-hover uppercase">
          Está pasando ahora
        </p>
        <h1 className="font-display text-[13vh] leading-[0.95] md:leading-[0.82] uppercase text-ritual-bone mt-2">
          {state.festival.name}
        </h1>
        <p className="font-subtitle font-black text-2xl uppercase text-ritual-gray-light-3 mt-2">
          {formatDate(state.festival.start_date, { day: 'numeric', month: 'long' })}
          {state.festival.end_date && state.festival.end_date !== state.festival.start_date && (
            <> — {formatDate(state.festival.end_date, { day: 'numeric', month: 'long' })}</>
          )}
        </p>
        <Link
          href={routes.festivals.detail(state.festival.id)}
          className="font-figure text-lg tracking-wider bg-ritual-red text-ritual-bone px-6 py-3 mt-8 w-fit"
        >
          VER EL FESTIVAL
        </Link>
      </section>
    )
  }

  if (state.kind === 'morning-after') return <MorningAfterHero event={state.event} image={resolvedBg} />
  if (state.kind === 'interested-only') return <InterestedOnlyHero event={state.event} image={resolvedBg} />
  if (state.kind === 'past-only') return <PastOnlyHero event={state.event} yearsAgo={state.yearsAgo} image={resolvedBg} />
  if (state.kind === 'first-time') return <FirstTimeHero seeds={seeds} />
  if (state.kind === 'guest') {
    if (featuredEvents && featuredEvents.length > 1) {
      return (
        <FeaturedHeroSlider
          events={featuredEvents}
          renderSlide={(ev) => (
            <GuestHero event={ev} image={resolvedBg} suggestions={suggestions} />
          )}
        />
      )
    }
    return <GuestHero event={featuredEvents?.[0] ?? state.event} image={resolvedBg} suggestions={suggestions} />
  }

  const event = state.kind === 'show-today' ? state.event : state.nextShow
  const artists = event.lineups?.map((l) => l.artists.name) ?? []
  const headlinerArtist = event.lineups?.[0]?.artists
  const headliner = artists[0] ?? event.name ?? 'Recital'
  const venueName = event.venues?.name ?? ''
  const venueLocation = [event.venues?.city, event.venues?.country].filter(Boolean).join(', ')
  const days = state.kind === 'show-today' ? 0 : state.daysUntil
  const attendance = event.attendance?.[0]
  const hasTicket = Boolean(attendance?.has_ticket)
  const zone = attendance?.zone?.trim() || null
  const mobileDateLine = formatDate(event.date, { weekday: 'long', day: 'numeric', month: 'long' })
  const desktopDateLine = zone ? `${mobileDateLine} · ${zone}` : mobileDateLine
  const ticketUrl = safeHref(event.ticket_url)

  return (
    <>
      {/* En mobile la acción vive fija sobre el talón de navegación —
          compartida entre el hero de escritorio y el mobile: es la misma
          entrada, no una por breakpoint. */}
      {hasTicket && <MobileHeroAction label="Abrir mi entrada" onClick={openTicket} />}

      {/* Escritorio: talón 3D, contador en hueco y butaca hardcodeada —
          ninguno de los tres entra en mobile (issue #82). */}
      <section className="relative min-h-screen snap-start overflow-hidden bg-ritual-panel hidden md:block">
      {/* El bloque tonal va siempre, debajo de la foto: si la fuente externa
          no resolvió imagen el hero igual tiene volumen en vez de negro
          plano, que es como el diseño lo piensa sin fotos. */}
      <div className="absolute inset-0 ritual-photo-fallback" />
      {/* Hero "B1": la foto va a pantalla completa y nítida (gris, apenas
          contrastada). Se encuadra con la banda al centro-derecha (40% 25%):
          es donde queda el talón flotando, sin tapar las caras. */}
      {resolvedBg && <PhotoBackdrop image={resolvedBg} position="50% 25%" priority />}
      {resolvedBg && headlinerArtist?.image_credit && (
        <PhotoCredit
          credit={{
            label: headlinerArtist.image_credit,
            href: headlinerArtist.image_source_url ?? null,
            license: headlinerArtist.image_license ?? null,
          }}
          className="absolute right-6 bottom-4 z-20"
        />
      )}
      {/* Degradado oscuro sólo detrás del texto (izquierda → transparente al
          ~60%). Al abrir la entrada se retira casi del todo (1 → .25): la
          foto se revela justo cuando el talón pasa a ser el protagonista. */}
      <div
        className="pointer-events-none absolute inset-0 ritual-hero-scrim-x motion-safe:transition-opacity motion-safe:duration-700"
        style={{ opacity: open ? 0.25 : 1 }}
      />

      {/*
        Todo el texto del hero vive en una sola capa para que al abrir la
        entrada se retire junto: se desvanece y se corre 26px a la izquierda,
        dejándole la pantalla al talón. Va en la misma grilla de dos columnas
        (Container) que el header, así su borde izquierdo coincide con el logo.
      */}
      <div
        className="absolute inset-0 z-20 pt-16 motion-safe:transition-[opacity,transform] motion-safe:duration-[620ms]"
        style={{
          transitionTimingFunction: 'var(--ease-ritual)',
          opacity: open ? 0 : 1,
          transform: open ? 'translateX(-26px)' : 'translateX(0)',
          pointerEvents: open ? 'none' : undefined,
        }}
      >
        <Container className="grid h-full grid-cols-2 items-center gap-16">
          <div className="flex flex-col items-start gap-[14px]">
            <HeroTag>{days === 0 ? 'es hoy' : `Se viene · en ${days} ${days === 1 ? 'día' : 'días'}`}</HeroTag>
            <h1 className="font-display text-[clamp(64px,6.7vw,96px)] leading-[0.95] uppercase text-ritual-bone">
              {headliner}
            </h1>
            {venueName && (
              <p className="font-subtitle font-black text-2xl uppercase text-ritual-gray-light-3">
                {formatDate(event.date, { weekday: 'short', day: 'numeric', month: 'short' })} · {venueName}{venueLocation && ` · ${venueLocation}`}
              </p>
            )}
            <p className="font-body text-[17px] leading-normal text-ritual-gray-light-3 max-w-[460px]">
              {hasTicket
                ? 'Cada show que vas a ver se guarda como un talón de hierro. Cortalo cuando vuelvas y queda en tu archivo.'
                : '¿Ya la sacaste?'}
            </p>
            <div className="flex flex-wrap items-center gap-3 mt-4">
              {hasTicket ? (
                <button
                  type="button"
                  onClick={openTicket}
                  className="hidden md:inline-block ritual-cta font-figure text-xl tracking-wider bg-ritual-red text-ritual-bone px-8 py-3.5"
                >
                  ABRIR MI ENTRADA
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      startTransition(async () => {
                        await setTicket({ eventId: event.id, hasTicket: true })
                        router.refresh()
                      })
                    }}
                    className="ritual-cta font-figure text-xl tracking-wider bg-ritual-red text-ritual-bone px-8 py-3.5 disabled:opacity-60"
                  >
                    Ya tengo entrada
                  </button>
                  {ticketUrl && (
                    <a
                      href={ticketUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ritual-btn inline-flex items-center min-h-[44px] font-label text-ritual-micro tracking-[0.14em] text-ritual-bone bg-ritual-ink/85 backdrop-blur-sm uppercase border border-ritual-border-2 hover:border-ritual-bone/60 hover:bg-ritual-ink px-4 py-3"
                    >
                      Comprar entrada
                    </a>
                  )}
                </>
              )}
              <Link
                href={routes.events.detail(event.id)}
                className="ritual-btn inline-flex items-center min-h-[44px] font-label text-ritual-micro tracking-[0.14em] text-ritual-bone bg-ritual-ink/85 backdrop-blur-sm uppercase border border-ritual-border-2 hover:border-ritual-bone/60 hover:bg-ritual-ink px-4 py-3"
              >
                Ver función
              </Link>
            </div>
          </div>
        </Container>
      </div>

      {/* El talón flota sobre la foto, a la derecha, inclinado y con sombra:
          ya no es una columna opaca que parte la imagen en dos. Al abrir sólo
          cambia transform: animar width/height reiniciaría el renderer de
          three.js del iframe y produce glitch. */}
      <div className="pointer-events-none absolute inset-0 z-10 pt-16">
        <Container className="grid h-full grid-cols-2 gap-16">
          <div />
          <HeroTicketColumn>
            {hasTicket ? (
              <div
                className="h-full w-full motion-safe:transition-transform motion-safe:duration-[1050ms]"
                style={{
                  transitionTimingFunction: 'var(--ease-ritual)',
                  transform: open ? 'scale(1.06)' : 'scale(1)',
                }}
              >
                <TicketEmbed
                  material="hierro"
                  transparent
                  artistLine1={headliner.toUpperCase()}
                  venue={venueName || 'A confirmar'}
                  address={venueLocation}
                  when={formatDate(event.date, { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase()}
                  date={toDateOnly(event.date)}
                  seat={zone ?? undefined}
                  seatShort={zone ?? undefined}
                  className="w-full h-full"
                  title={`Entrada — ${headliner}`}
                />
              </div>
            ) : (
              <HeroDraftTicket
                headliner={headliner}
                venue={venueName || 'A confirmar'}
                dateLabel={mobileDateLine}
              />
            )}
          </HeroTicketColumn>
        </Container>
      </div>

      {/* Sin esto el scroll snap se lee como que la pantalla termina acá. En
          mobile no hace falta: ahí abajo ya está la pila fija. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-6 z-20 hidden md:flex flex-col items-center gap-1.5 ritual-bob">
        <span className="font-label text-ritual-micro tracking-[0.24em] uppercase text-ritual-gray-mid-2">
          seguí bajando
        </span>
        <span className="font-figure text-[18px] leading-none text-ritual-gray-mid-2" aria-hidden="true">
          ↓
        </span>
      </div>

      {/* Apertura continua: el panel entra sobre la misma pantalla, sin
          navegar y sin tapar el talón — el diseño oscurece la foto y corre el
          objeto, no lo reemplaza por un modal. */}
      <div
        className="pointer-events-none absolute inset-0 z-[15] bg-ritual-bg motion-safe:transition-opacity motion-safe:duration-[620ms]"
        style={{ transitionTimingFunction: "var(--ease-ritual)", opacity: open ? 0.62 : 0 }}
        aria-hidden="true"
      />

      {open && (
        <div className="absolute inset-x-0 bottom-0 z-30 px-6 md:px-10 pb-[var(--ritual-mobile-clearance)] md:pb-16">
          <TicketPass
            headliner={headliner}
            venueName={venueName}
            venueLocation={venueLocation}
            dateLine={desktopDateLine}
            onClose={() => setOpen(false)}
          />
        </div>
      )}
      </section>

      {/* Mobile: sin talón 3D, sin butaca inventada — badge, headliner, sede,
          meta honesto y "Lo último que viste" (issue #82). El CTA ya está
          hoisted arriba, sobre el talón de navegación. */}
      <div className="md:hidden">
        <TonightMobileHero state={state} image={resolvedBg} details={details} />
        <RecentSeenList events={recentSeen} />

        {open && (
          <div className="fixed inset-x-0 bottom-[var(--ritual-mobile-clearance)] z-40 px-5 md:hidden">
            <TicketPass
              headliner={headliner}
              venueName={venueName}
              venueLocation={venueLocation}
              dateLine={mobileDateLine}
              onClose={() => setOpen(false)}
            />
          </div>
        )}
      </div>
    </>
  )
}
