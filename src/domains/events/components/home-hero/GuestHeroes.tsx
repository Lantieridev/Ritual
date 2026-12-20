import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTransition, type ReactNode } from 'react'
import { useMutation, gql } from 'urql'
import { Container } from '@/src/core/components/layout/Container'
import { PhotoCredit } from '@/src/core/components/ui/PhotoCredit'
import { routes } from '@/src/core/lib/routes'
import { formatDate } from '@/src/core/lib/utils'
import type { EventWithAttendance, EventWithRelations } from '@/src/domains/events/service'
import { DESKTOP_PRIMARY, DESKTOP_SECONDARY, HeroTag, MobileHomeHeader, PhotoHero, headlinerOf } from './shared'

const SetAttendanceStatusMutation = gql`
  mutation SetAttendanceStatus($eventId: ID!, $status: AttendanceStatus!) {
    setAttendanceStatus(eventId: $eventId, status: $status) { error }
  }
`

export function InterestedOnlyHero({
  event,
  image,
}: {
  event: EventWithAttendance
  image: string | null
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [, setAttendanceStatus] = useMutation(SetAttendanceStatusMutation)
  const place = [event.venues?.name, event.venues?.city].filter(Boolean).join(' · ')
  const headlinerArtist = event.lineups?.[0]?.artists
  const slideImage = headlinerArtist?.image_url ?? image

  return (
    <PhotoHero image={slideImage} position="40% 25%">
      {slideImage && headlinerArtist?.image_credit && (
        <PhotoCredit
          credit={{
            label: headlinerArtist.image_credit,
            href: headlinerArtist.image_source_url ?? null,
            license: headlinerArtist.image_license ?? null,
          }}
          className="absolute right-4 bottom-2 z-20 md:right-6 md:bottom-4"
        />
      )}
      <MobileHomeHeader />
      <div className="absolute inset-x-5 bottom-5 z-20 md:inset-x-0 md:bottom-0 md:top-16 md:flex md:items-center">
        <Container padded={false} className="md:flex md:h-full md:items-center">
          <div className="flex flex-col items-start gap-[10px] md:gap-[14px] md:max-w-3xl">
            <HeroTag>Me interesa</HeroTag>
            <h1 className={`font-display ${guestTitleSize(headlinerOf(event))} leading-[0.95] tracking-[-0.02em] uppercase text-ritual-bone`}>
              {headlinerOf(event)}
            </h1>
            <p className="font-subtitle font-black text-[22px] md:text-2xl leading-none uppercase text-ritual-gray-light-3">
              {[formatDate(event.date, { weekday: 'short', day: '2-digit', month: 'short' }), place].filter(Boolean).join(' · ')}
            </p>
            <p className="font-body text-[14px] md:text-[17px] md:leading-normal text-ritual-gray-light-3 max-w-[296px] md:max-w-[460px]">
              ¿Vas a ir?
            </p>
            <div className="flex flex-wrap items-center gap-3 mt-2 md:mt-4">
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  startTransition(async () => {
                    await setAttendanceStatus({ eventId: event.id, status: 'going' })
                    router.refresh()
                  })
                }}
                className={`inline-flex ${DESKTOP_PRIMARY} disabled:opacity-60`}
              >
                Voy
              </button>
              <Link href={routes.events.detail(event.id)} className={`inline-flex ${DESKTOP_SECONDARY}`}>
                Ver función
              </Link>
            </div>
          </div>
        </Container>
      </div>
    </PhotoHero>
  )
}

/**
 * Mobile title size for the guest hero. A single word longer than 12 letters
 * (e.g. "Fundamentalistas") does not fit a 390px screen at 66px and gets cut,
 * so long words scale with the viewport instead.
 */
export function guestTitleSize(title: string): string {
  const longestWord = Math.max(0, ...title.split(/\s+/).map((word) => word.length))
  return longestWord > 12
    ? 'text-[clamp(36px,12.5vw,66px)] md:text-[clamp(44px,4vw,80px)]'
    : 'text-[66px] md:text-[clamp(64px,6.7vw,96px)]'
}

/** Sin sesión: misma maqueta, fuente de datos del catálogo, sin fingir personalización. */
export function GuestHero({
  event,
  image,
  suggestions,
}: {
  event: EventWithRelations | undefined
  image: string | null
  /** La franja de sugerencias (issue #81), ya resuelta como elemento — ver JD-006 en HomeHero.tsx. */
  suggestions?: ReactNode
}) {
  const place = event ? [event.venues?.name, event.venues?.city].filter(Boolean).join(' · ') : ''
  const headlinerArtist = event?.lineups?.[0]?.artists
  const slideImage = headlinerArtist?.image_url ?? image

  return (
    <>
      {event ? (
        <PhotoHero image={slideImage} position="40% 25%">
          {slideImage && headlinerArtist?.image_credit && (
            <PhotoCredit
              credit={{
                label: headlinerArtist.image_credit,
                href: headlinerArtist.image_source_url ?? null,
                license: headlinerArtist.image_license ?? null,
              }}
              className="absolute right-4 bottom-2 z-20 md:right-6 md:bottom-4"
            />
          )}
          <MobileHomeHeader guest />
          {/* One DOM for both breakpoints: on mobile the text hugs the bottom
              of the photo; on desktop it is the left cell of a two-column grid
              (same container as the header) with the 3D ticket floating in the
              right cell. The ticket shows for guests too, with the sample show
              and no seat: Ritual has no such data. */}
          <div className="absolute inset-x-5 bottom-5 z-20 md:inset-x-0 md:bottom-0 md:top-16 md:flex md:items-center">
            <Container padded={false} className="md:flex md:h-full md:items-center">
              <div className="flex flex-col items-start gap-[10px] md:gap-[14px] md:max-w-3xl">
                <HeroTag>Se viene</HeroTag>
                <h1 className={`font-display ${guestTitleSize(headlinerOf(event))} leading-[0.95] tracking-[-0.02em] uppercase text-ritual-bone`}>
                  {headlinerOf(event)}
                </h1>
                <p className="font-subtitle font-black text-[22px] md:text-2xl leading-none uppercase text-ritual-gray-light-3">
                  {[formatDate(event.date, { weekday: 'short', day: '2-digit', month: 'short' }), place].filter(Boolean).join(' · ')}
                </p>
                <p className="font-body text-[14px] md:text-[17px] md:leading-normal text-ritual-gray-light-3 max-w-[296px] md:max-w-[460px]">
                  Próximos shows en vivo en la comunidad Ritual.
                </p>
                <div className="hidden md:flex flex-wrap items-center gap-3 mt-4">
                  <Link href={routes.signup} className={`inline-flex ${DESKTOP_PRIMARY}`}>
                    Crear cuenta
                  </Link>
                  <Link href={routes.events.detail(event.id)} className={`inline-flex ${DESKTOP_SECONDARY}`}>
                    Ver el show
                  </Link>
                </div>
              </div>
            </Container>
          </div>
        </PhotoHero>
      ) : (
        // Sin show en el catálogo no hay foto que sostener: el header va en el
        // flujo y la tarjeta sube, en vez de dejar un bloque negro vacío.
        <section className="snap-start bg-ritual-panel px-5 pt-3 md:px-10 md:pt-24">
          <MobileHomeHeader guest inFlow />
        </section>
      )}

      {suggestions}

      <Container padded={false} className="mt-6 md:mt-10">
      <div className="mx-5 border-2 border-dashed border-ritual-mobile-dashed px-4 py-[18px] md:mx-0 md:max-w-xl">
        <p className="font-display text-[26px] leading-[0.94] uppercase text-ritual-bone">
          Sumate a<br />Ritual
        </p>
        <p className="font-body italic text-[13px] text-ritual-gray-text mt-2">
          Creá tu cuenta para guardar tus shows, seguir artistas y armar tu propio archivo.
        </p>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 mt-5">
          <Link
            href={routes.signup}
            className="flex md:inline-flex w-full sm:w-auto min-h-[48px] px-6 items-center justify-center font-figure text-lg tracking-wider bg-ritual-red text-ritual-white"
          >
            Crear cuenta
          </Link>
          <Link
            href={routes.login}
            className="flex md:inline-flex w-full sm:w-auto min-h-[48px] px-6 items-center justify-center font-label text-ritual-micro tracking-[0.16em] uppercase border border-ritual-border text-ritual-bone"
          >
            Probar la demo
          </Link>
        </div>
      </div>
      </Container>
    </>
  )
}
