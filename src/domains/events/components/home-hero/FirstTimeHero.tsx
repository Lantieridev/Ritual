import Link from 'next/link'
import { Suspense, use } from 'react'
import { MobileHeroAction } from '@/src/core/components/layout/MobileAction'
import { routes } from '@/src/core/lib/routes'
import { DESKTOP_PRIMARY, DESKTOP_SECONDARY, LIST_KICKER, Wordmark } from './shared'

/**
 * Shape of `getFirstTimeSeeds`'s result (`recommendations/seeds.ts`),
 * duplicated structurally instead of imported: `recommendations` composes
 * `events` + `taste` (ADR 0001), so only `app/` is meant to import it —
 * `events` never imports back from it.
 */
export interface SeedSet {
  names: string[]
  note: string
}

const PROMISES = [
  { n: '01', label: 'El show de esta noche, con la hora y cómo llegar' },
  { n: '02', label: 'Tu entrada, lista para la puerta' },
  { n: '03', label: 'Los que no te perderías, según lo que cargues' },
]

/** El talón sin emitir: el mismo troquel del sistema, sin tinta todavía. */
function UnissuedTicket() {
  return (
    <div aria-hidden className="mx-6 md:mx-0 md:max-w-md h-[168px] overflow-hidden flex border-2 border-dashed border-ritual-mobile-dashed">
      <div className="w-[52px] flex-none flex items-center justify-center border-r-2 border-dashed border-ritual-mobile-dashed">
        <span className="[writing-mode:vertical-rl] whitespace-nowrap font-label text-ritual-micro tracking-[0.36em] text-ritual-mobile-ghost-label">
          SIN EMITIR
        </span>
      </div>
      <div className="flex-1 min-w-0 flex flex-col justify-between px-[14px] pt-[14px] pb-4">
        <span className="font-label text-ritual-micro tracking-[0.24em] uppercase text-ritual-mobile-ghost-label">Talón Nº 0000001</span>
        <span className="font-display text-[30px] leading-[0.88] uppercase text-ritual-mobile-ghost">
          Tu primer<br />talón
        </span>
        <span
          className="block w-24 h-4"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, var(--color-ritual-mobile-ghost) 0 2px, transparent 2px 5px, var(--color-ritual-mobile-ghost) 5px 6px, transparent 6px 10px)',
          }}
        />
      </div>
    </div>
  )
}

/**
 * Los chips de semilla ya resueltos, más la nota honesta del escalón de la
 * escalera que los produjo (issue #81's seed ladder) — `pickSeeds` decide
 * cuál es, nunca se inventa acá.
 */
function SeedChips({ seeds }: { seeds: SeedSet }) {
  return (
    <>
      <div className="flex flex-wrap gap-2 mt-3">
        {seeds.names.map((name) => (
          <Link
            key={name}
            href={`${routes.events.search}?artist=${encodeURIComponent(name)}`}
            className="min-h-[48px] flex items-center gap-2 px-[14px] border border-ritual-mobile-line font-figure text-[17px] tracking-[0.08em] uppercase text-ritual-gray-light-3"
          >
            {name}
            <span aria-hidden className="font-label text-[12px] text-ritual-red">+</span>
          </Link>
        ))}
      </div>
      <p className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-mid mt-3">{seeds.note}</p>
    </>
  )
}

/** Resuelve la Promise de semillas en su propio Suspense (mismo patrón que `ResolvedTonightMeta`) — nunca bloquea el resto del hero. */
function ResolvedSeedChips({ seeds }: { seeds: Promise<SeedSet> }) {
  return <SeedChips seeds={use(seeds)} />
}

/**
 * Mientras las semillas resuelven (o si no se pasó `seeds`): dos filas en
 * hueco y un status accesible — nunca una lista inventada. El status vive
 * FUERA del bloque `aria-hidden`: un ancestro `aria-hidden` saca del árbol
 * de accesibilidad a todos sus descendientes, status incluido.
 */
function SeedChipsFallback() {
  return (
    <div className="mt-3">
      <div aria-hidden="true" className="flex flex-wrap gap-2">
        <div className="min-h-[48px] w-28 border border-ritual-mobile-line" />
        <div className="min-h-[48px] w-28 border border-ritual-mobile-line" />
      </div>
      <span role="status" className="sr-only">Buscando tus primeras semillas</span>
    </div>
  )
}

/** Primera vez: no es un vacío, es un talón sin emitir. */
export function FirstTimeHero({ seeds }: { seeds?: Promise<SeedSet> }) {
  return (
    <>
      <section className="relative snap-start bg-ritual-mobile-blank flex flex-col gap-[22px] px-5 pt-3 pb-6 md:min-h-screen md:justify-center md:px-10 md:pt-24">
        <div className="md:hidden flex items-center min-h-[44px]">
          <Wordmark />
        </div>
        <UnissuedTicket />
        <div>
          <div className="flex items-center gap-[9px]">
            <span className="w-6 h-[2px] bg-ritual-red" />
            <span className="font-label text-ritual-micro tracking-[0.26em] uppercase text-ritual-gray-text">
              no hay nada que abrir todavía
            </span>
          </div>
          <h1 className="font-display text-[44px] md:text-[9vh] leading-[0.95] md:leading-[0.86] tracking-[-0.02em] uppercase text-ritual-bone mt-3">
            Empezá por<br />el último<br />que viste
          </h1>
          <p className="font-body italic text-[14.5px] text-ritual-gray-text mt-[10px] max-w-[290px]">
            Ritual no arranca vacío: arranca con lo que ya fuiste. Los shows viejos también son talones.
          </p>
          <div className="hidden md:flex flex-wrap items-center gap-3 mt-8">
            <Link href={routes.events.search} className={`inline-flex ${DESKTOP_PRIMARY}`}>
              Buscar mi primer show
            </Link>
            <Link href={routes.events.new} className={`inline-flex ${DESKTOP_SECONDARY}`}>
              Cargarlo a mano
            </Link>
          </div>
        </div>
      </section>

      <div className="px-5 pt-6 md:px-10">
        <p className={LIST_KICKER}>¿A cuál de estos fuiste?</p>
        {seeds ? (
          <Suspense fallback={<SeedChipsFallback />}>
            <ResolvedSeedChips seeds={seeds} />
          </Suspense>
        ) : (
          <SeedChipsFallback />
        )}
        <p className="font-body italic text-[12.5px] text-ritual-gray-mid mt-[6px]">
          Tocá uno y buscás sus shows para marcar el que viste.
        </p>
      </div>

      <div className="px-5 pt-[26px] mt-2 border-t border-ritual-surface-high md:px-10">
        <p className={LIST_KICKER}>Lo que se va a llenar acá</p>
        {PROMISES.map(({ n, label }) => (
          <div key={n} className="flex items-center gap-[14px] py-[13px] border-b border-ritual-surface-high">
            {/* El número es tinta fantasma a propósito (todavía no se llenó):
                decorativo, el orden no aporta nada al que escucha la lista. */}
            <span aria-hidden className="w-11 flex-none font-display text-[26px] text-ritual-mobile-ghost">{n}</span>
            <span className="flex-1 font-subtitle font-extrabold text-[19px] leading-none uppercase text-ritual-gray-mid-2">
              {label}
            </span>
          </div>
        ))}
      </div>

      <MobileHeroAction
        label="Buscar mi primer show"
        href={routes.events.search}
        altLabel="Cargarlo a mano"
        altHref={routes.events.new}
      />
    </>
  )
}
