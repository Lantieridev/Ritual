import Link from 'next/link'
import { MobileHeroAction } from '@/src/core/components/layout/MobileAction'
import { routes } from '@/src/core/lib/routes'
import { formatDate } from '@/src/core/lib/utils'
import type { EventWithAttendance } from '@/src/domains/events/service'
import { MorningAfterScore } from '../MorningAfterScore'
import { DESKTOP_PRIMARY, HeroBottom, LIST_KICKER, MobileHomeHeader, PhotoHero, StateBadge, headlinerOf } from './shared'

/** La mañana después: el show de anoche todavía sin puntuar. */
export function MorningAfterHero({ event, image }: { event: EventWithAttendance; image: string | null }) {
  const details = [headlinerOf(event), event.venues?.name, 'anoche'].filter(Boolean).join(' · ')
  const pending = [
    { label: 'Escribir la reseña', hint: 'Dos líneas alcanzan', href: routes.events.detail(event.id), tone: 'text-ritual-bone' },
    { label: 'Cargar el gasto', hint: 'Entrada, viaje, birra', href: routes.events.expenses(event.id), tone: 'text-ritual-red' },
  ]

  return (
    <>
      <PhotoHero image={image} position="44% 34%">
        <MobileHomeHeader />
        <StateBadge tone="bone">Anoche · sin puntuar</StateBadge>
        <HeroBottom>
          <h1 className="font-display text-[62px] md:text-[11vh] leading-[0.95] md:leading-[0.82] tracking-[-0.02em] uppercase text-ritual-bone">
            ¿Cómo<br />estuvo?
          </h1>
          <p className="font-subtitle font-black text-[22px] leading-none uppercase text-ritual-gray-light-3 mt-[10px]">
            {details}
          </p>
          <p className="font-body italic text-[14px] text-ritual-gray-text mt-2 max-w-[290px]">
            Escribilo hoy o no lo escribís nunca. Con el puntaje solo ya alcanza.
          </p>
          <div className="md:max-w-sm">
            <MorningAfterScore eventId={event.id} />
          </div>
        </HeroBottom>
      </PhotoHero>

      <div className="px-5 pt-[22px] md:px-10 md:pt-10">
        <p className={LIST_KICKER}>Lo que queda de anoche</p>
        {pending.map(({ label, hint, href, tone }) => (
          <Link key={label} href={href} className="flex items-center gap-3 py-[14px] min-h-[60px] border-b border-ritual-surface-high">
            <span className="flex-1">
              <span className={`block font-subtitle font-black text-[21px] leading-none uppercase ${tone}`}>{label}</span>
              <span className="block font-label text-ritual-micro tracking-[0.1em] uppercase text-ritual-gray-mid-2 mt-1">{hint}</span>
            </span>
            <span aria-hidden className="font-label text-[13px] text-ritual-red">→</span>
          </Link>
        ))}
      </div>

      <MobileHeroAction label="Puntuar anoche" href={routes.events.detail(event.id)} />
    </>
  )
}

/** Sólo pasado: la efeméride manda, las sugerencias quedan debajo como salida. */
export function PastOnlyHero({
  event,
  yearsAgo,
  image,
}: {
  event: EventWithAttendance
  yearsAgo: number | null
  image: string | null
}) {
  const rating = event.attendance?.[0]?.rating
  // Menos de un año no es efeméride (buildHomeHeroState nunca lo manda, pero
  // "hace 0 años" no puede llegar a pantalla aunque cambie el cálculo).
  const kicker =
    yearsAgo === null || yearsAgo < 1
      ? 'Lo último que viste'
      : yearsAgo === 1
        ? 'Hace un año, hoy'
        : `Hace ${yearsAgo} años, hoy`
  const dateLine = [
    formatDate(event.date, { day: '2-digit', month: 'short', year: 'numeric' }),
    rating ? `le pusiste ${rating}/5` : null,
  ]
    .filter(Boolean)
    .join(' · ')
  const place = [event.venues?.name, event.venues?.city].filter(Boolean).join(' · ')

  return (
    <>
      <PhotoHero image={image} position="60% 26%" scrim="past">
        <MobileHomeHeader />
        <StateBadge>{kicker}</StateBadge>
        <HeroBottom>
          <p className="font-figure text-[19px] tracking-[0.14em] uppercase text-ritual-red">{dateLine}</p>
          <h1 className="font-display text-[64px] md:text-[11vh] leading-[0.95] md:leading-[0.82] tracking-[-0.02em] uppercase text-ritual-bone mt-1">
            {headlinerOf(event)}
          </h1>
          {place && (
            <p className="font-subtitle font-black text-[21px] leading-none uppercase text-ritual-gray-light-3 mt-2">{place}</p>
          )}
          <p className="font-body italic text-[14px] text-ritual-gray-text mt-2 max-w-[300px]">
            No tenés nada próximo cargado. Mientras, tu colección sigue acá.
          </p>
          <div className="flex flex-wrap items-center gap-3 mt-[14px]">
            <Link
              href={routes.events.detail(event.id)}
              className="inline-flex items-center gap-2 min-h-[48px] px-[15px] border border-ritual-gray-muted font-figure text-[16px] tracking-[0.1em] uppercase text-ritual-bone"
            >
              Ver ese show <span aria-hidden className="text-ritual-red">→</span>
            </Link>
            <Link href={routes.events.new} className={`hidden md:inline-flex ${DESKTOP_PRIMARY}`}>
              Cargar un show
            </Link>
          </div>
        </HeroBottom>
      </PhotoHero>

      <MobileHeroAction label="Cargar un show" href={routes.events.new} />
    </>
  )
}
