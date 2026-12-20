import Link from 'next/link'
import type { ReactNode } from 'react'
import { routes } from '@/src/core/lib/routes'
import type { EventWithRelations } from '@/src/domains/events/service'
import { PhotoBackdrop } from '@/src/domains/demo/FallbackImage'

export const DESKTOP_PRIMARY = 'items-center justify-center font-figure text-xl tracking-wider bg-ritual-red text-ritual-white px-8 py-3.5'
export const DESKTOP_SECONDARY = 'items-center justify-center font-label text-ritual-micro tracking-[0.14em] text-ritual-bone bg-ritual-ink/85 backdrop-blur-sm uppercase border border-ritual-border-2 hover:border-ritual-bone/60 hover:bg-ritual-ink px-6 py-3'
export const LIST_KICKER = 'font-label text-ritual-micro tracking-[0.24em] uppercase text-ritual-gray-mid-2'

export function headlinerOf(event: EventWithRelations): string {
  return event.lineups?.[0]?.artists.name ?? event.name ?? 'Recital'
}

export function Wordmark() {
  return (
    <span className="font-display text-[20px] tracking-[0.06em] uppercase text-ritual-bone">
      Ritu<span className="text-ritual-red">al</span>
    </span>
  )
}

/**
 * Isotipo arriba en mobile (en desktop ya está el Navbar). Sobre una foto va
 * absoluto; `inFlow` lo deja en el flujo cuando no hay foto debajo.
 */
export function MobileHomeHeader({ guest = false, inFlow = false }: { guest?: boolean; inFlow?: boolean }) {
  const position = inFlow ? '' : 'absolute top-3 inset-x-5 z-20'
  return (
    <div className={`md:hidden ${position} flex items-center justify-between min-h-[44px]`}>
      <Wordmark />
      {guest && (
        <Link
          href={routes.login}
          className="flex items-center min-h-[44px] font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-bone border-b border-ritual-red"
        >
          Entrar
        </Link>
      )}
    </div>
  )
}

export function StateBadge({ children, tone = 'red' }: { children: ReactNode; tone?: 'red' | 'bone' }) {
  const colors = tone === 'bone' ? 'bg-ritual-bone text-ritual-panel' : 'bg-ritual-red text-ritual-white'
  return (
    <p className={`absolute left-5 top-[80px] md:left-10 md:top-24 z-20 font-label text-ritual-micro font-bold tracking-[0.26em] uppercase px-[9px] py-[5px] ${colors}`}>
      {children}
    </p>
  )
}

/*
 * Scrim sobre la foto. "Sólo pasado" lo lleva un poco más cerrado que el
 * resto (.45 al 60%, .62 arriba) porque su texto es más largo — valores del
 * prototipo, no del ojo.
 */
const SCRIMS = {
  default: 'from-ritual-panel from-[10%] via-ritual-panel/40 via-[58%] to-ritual-panel/60',
  past: 'from-ritual-panel from-[10%] via-ritual-panel/45 via-[60%] to-ritual-panel/62',
} as const

export function PhotoHero({
  image,
  position,
  scrim = 'default',
  children,
}: {
  image: string | null
  position: string
  scrim?: keyof typeof SCRIMS
  children: ReactNode
}) {
  return (
    <section className="relative h-[472px] md:h-auto md:min-h-screen snap-start overflow-hidden bg-ritual-panel">
      <div className="absolute inset-0 ritual-photo-fallback" />
      {image && <PhotoBackdrop image={image} position={position} priority />}
      {/* Mobile fades to the panel at the bottom (text sits there); desktop
          darkens only the text side (left) so the band stays visible. */}
      <div className={`absolute inset-0 bg-gradient-to-t md:hidden ${SCRIMS[scrim]}`} />
      <div className="absolute inset-0 hidden md:block ritual-hero-scrim-x" />
      {children}
    </section>
  )
}

/**
 * The 3D ticket, floating over the photo on the right (desktop only), tilted
 * and with a drop shadow. It is not a column with its own background: the
 * ticket page renders transparent (`TicketEmbed transparent`), so the band in
 * the photo stays visible around it. It lives in the second cell of the hero
 * grid, aligned with the header container. `drop-shadow` follows the ticket's
 * alpha, unlike a box shadow on the iframe rectangle.
 */
export function HeroTicketColumn({ children }: { children: ReactNode }) {
  return (
    <div
      data-testid="hero-ticket-column"
      className="pointer-events-none relative hidden h-full min-h-0 items-center justify-center md:flex"
    >
      <div
        data-testid="hero-ticket-float"
        className="h-[min(74vh,700px)] w-full max-w-[560px]"
        style={{ transform: 'rotate(-6deg)', filter: 'drop-shadow(0 50px 60px rgba(0,0,0,.8))' }}
      >
        {children}
      </div>
    </div>
  )
}

/** Small red tag above the hero title (in flow, so it aligns with the text column). */
export function HeroTag({ children }: { children: ReactNode }) {
  return (
    <p className="w-fit bg-ritual-red px-[10px] py-[6px] font-label text-ritual-micro md:text-[11px] font-bold tracking-[0.26em] md:tracking-[0.2em] uppercase text-ritual-white">
      {children}
    </p>
  )
}

export function HeroBottom({ children }: { children: ReactNode }) {
  return <div className="absolute inset-x-5 bottom-5 md:inset-x-10 md:bottom-16 z-20 md:max-w-2xl">{children}</div>
}
