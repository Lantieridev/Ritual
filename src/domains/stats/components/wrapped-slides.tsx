import { FallbackImage } from '@/src/domains/demo/FallbackImage'
import { CountUp } from './CountUp'
import type { WrappedSlide } from './WrappedStories'

export interface CurrencyTotal {
  currency: string
  total: number
}

export interface WrappedSlidesInput {
  selectedYear: number
  showCount: number
  uniqueVenues: number
  spentThisYear: ReadonlyArray<CurrencyTotal>
  topArtists: ReadonlyArray<{ name: string; count: number; image: string | null }>
  topVenues: ReadonlyArray<readonly [name: string, count: number]>
  bestNight: { title: string; venue: string | null; rating: number | null; image: string | null } | null
}

/** Fine film grain as an inline SVG, so no texture file is fetched or exported. */
function grain(rgb: string, alpha: number) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${rgb} 0 0 0 0 ${rgb} 0 0 0 0 ${rgb} 0 0 0 ${alpha} 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>`
  return `url("data:image/svg+xml;utf8,${svg}")`
}
const IRON = grain('1', 0.22)
const PAPER = grain('0', 0.16)
const PAPER_BG = '#EDE9DF'

export function formatARS(amount: number) {
  return `$${amount.toLocaleString('es-AR', { maximumFractionDigits: 0 })}`
}

function plural(n: number, one: string, many: string) {
  return n === 1 ? one : many
}

/** Stagger index for the entrance animation. */
function st(i: number): React.CSSProperties {
  return { '--i': i } as React.CSSProperties
}

/** Full-bleed texture or photo behind a plate, always darkened so the type reads. */
function Backdrop({ image, texture = IRON, push = true }: { image?: string | null; texture?: string; push?: boolean }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-ritual-bg" aria-hidden="true">
      <div className="absolute inset-0 bg-gradient-to-br from-ritual-panel via-ritual-bg to-ritual-bg" />
      <div className="absolute inset-0 opacity-70" style={{ backgroundImage: texture, backgroundSize: '160px' }} />
      {image && (
        <div className={`absolute inset-0 ${push ? 'wrp-push' : ''}`}>
          <FallbackImage src={image} alt="" fill sizes="384px" className="object-cover" priority />
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-ritual-bg via-ritual-bg/55 to-ritual-bg/25" />
    </div>
  )
}

function Eyebrow({ children, i = 0 }: { children: React.ReactNode; i?: number }) {
  return (
    <p className="wrp-in font-label text-[11px] tracking-[0.3em] uppercase text-ritual-red-hover" style={st(i)}>
      {children}
    </p>
  )
}

function Ghost({ children }: { children: React.ReactNode }) {
  return (
    <p aria-hidden="true" className="absolute -bottom-[2%] -right-[4%] select-none font-display text-[min(16rem,46cqh)] leading-none text-ritual-bone/[0.06]">
      {children}
    </p>
  )
}

function Frame({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`absolute inset-0 flex flex-col px-6 pt-[4.25rem] pb-16 ${className}`}>{children}</div>
}

function Cover({ d }: { d: WrappedSlidesInput }) {
  const photos = d.topArtists.filter((a) => a.image).slice(0, 3)
  return (
    <div className="absolute inset-0">
      <Backdrop />
      {photos.length > 0 && (
        <div className="absolute inset-x-0 top-0 h-[62%] grid" style={{ gridTemplateColumns: `repeat(${photos.length}, 1fr)` }} aria-hidden="true">
          {photos.map((a, n) => (
            <div key={a.name} className="wrp-in relative overflow-hidden" style={st(n)}>
              <FallbackImage src={a.image!} alt="" fill sizes="130px" className="object-cover wrp-push" />
              <div className="absolute inset-0 bg-ritual-bg/20" />
            </div>
          ))}
          <div className="absolute inset-0 bg-gradient-to-t from-ritual-bg via-transparent to-ritual-bg/40" />
        </div>
      )}
      <Frame className="justify-end">
        <Eyebrow>Tu resumen</Eyebrow>
        <p className="wrp-in font-display text-[min(8.5rem,22cqh)] leading-[0.85] mt-1 text-ritual-bone" style={st(1)}>{d.selectedYear}</p>
        <div className="wrp-grow h-1 w-24 bg-ritual-red mt-4" style={st(2)} />
        <p className="wrp-in font-label text-xs tracking-[0.18em] uppercase text-ritual-bone/80 mt-4" style={st(3)}>
          {d.showCount} {plural(d.showCount, 'show', 'shows')} · {d.uniqueVenues} {plural(d.uniqueVenues, 'sede', 'sedes')}
        </p>
      </Frame>
    </div>
  )
}

function Shows({ d }: { d: WrappedSlidesInput }) {
  const stubs = Math.min(d.showCount, 6)
  return (
    <div className="absolute inset-0">
      <Backdrop />
      <Ghost>{d.selectedYear}</Ghost>
      <Frame className="justify-center">
        <Eyebrow>Este año fuiste a</Eyebrow>
        <CountUp value={d.showCount} className="wrp-in block font-display text-[min(11rem,30cqh)] leading-[0.85] text-ritual-bone" />
        <p className="wrp-in font-label text-sm tracking-[0.2em] uppercase text-ritual-bone/80 mt-2" style={st(2)}>
          {plural(d.showCount, 'show', 'shows')} en {d.selectedYear}
        </p>
        <div className="mt-6 flex flex-wrap gap-2" aria-hidden="true">
          {Array.from({ length: stubs }, (_, n) => (
            <div
              key={n}
              className="wrp-pop h-12 w-8 border border-ritual-bg/30"
              style={{ ...st(n), '--r': `${(n % 2 === 0 ? -1 : 1) * (2 + (n % 3))}deg`, backgroundImage: PAPER, backgroundSize: '160px', backgroundColor: PAPER_BG } as React.CSSProperties}
            >
              <div className="mx-auto mt-1.5 h-1 w-5 bg-ritual-red" />
              <div className="mx-auto mt-1 h-px w-5 bg-ritual-bg/40" />
              <div className="mx-auto mt-1 h-px w-3 bg-ritual-bg/40" />
            </div>
          ))}
          {d.showCount > stubs && <span className="self-center font-label text-xs text-ritual-gray-light-3">+{d.showCount - stubs}</span>}
        </div>
      </Frame>
    </div>
  )
}

function TopArtist({ d }: { d: WrappedSlidesInput }) {
  const [top, ...rest] = d.topArtists
  return (
    <div className="absolute inset-0">
      <Backdrop image={top.image} />
      <Frame className="justify-end">
        <Eyebrow>Tu banda del año</Eyebrow>
        <p className="wrp-in font-display text-[min(3.75rem,11cqh)] uppercase leading-[0.9] text-ritual-bone break-words mt-2" style={st(1)}>{top.name}</p>
        <p className="wrp-in font-label text-xs tracking-[0.18em] uppercase text-ritual-bone/80 mt-3" style={st(2)}>
          <CountUp value={top.count} duration={900} /> {plural(top.count, 'show', 'shows')}
        </p>
        {rest.length > 0 && (
          <ol className="mt-5 space-y-1.5 border-t border-ritual-bone/20 pt-3">
            {rest.slice(0, 3).map((a, n) => (
              <li key={a.name} className="wrp-in flex items-baseline gap-3 font-label text-xs uppercase tracking-[0.12em] text-ritual-bone/80" style={st(3 + n)}>
                <span className="text-ritual-red-hover">{n + 2}</span>
                <span className="flex-1 truncate">{a.name}</span>
                <span>{a.count}×</span>
              </li>
            ))}
          </ol>
        )}
      </Frame>
    </div>
  )
}

function BestNight({ d }: { d: WrappedSlidesInput }) {
  const night = d.bestNight!
  return (
    <div className="absolute inset-0">
      <Backdrop />
      <div className="wrp-pop absolute inset-x-5 top-[3.75rem] bottom-14 flex flex-col px-4 py-4 text-ritual-bg shadow-[0_12px_40px_rgba(0,0,0,.6)]" style={{ ...st(0), backgroundColor: PAPER_BG, backgroundImage: PAPER, backgroundSize: '160px' }}>
        <p className="wrp-in font-label text-[11px] tracking-[0.3em] uppercase text-ritual-red" style={st(1)}>La mejor noche</p>
        <div className="wrp-in relative mt-3 flex-1 min-h-0 overflow-hidden bg-ritual-bg" style={st(2)}>
          {night.image ? (
            <FallbackImage src={night.image} alt="" fill sizes="340px" className="object-cover wrp-push" priority />
          ) : (
            <div className="absolute inset-0 opacity-70" style={{ backgroundImage: IRON, backgroundSize: '160px' }} />
          )}
        </div>
        <div className="my-3 border-t-2 border-dashed border-ritual-bg/40" aria-hidden="true" />
        <p className="wrp-in font-display text-[min(2.25rem,8cqh)] uppercase leading-[0.92] break-words" style={st(3)}>{night.title}</p>
        <div className="wrp-in mt-2 flex items-center justify-between gap-2 font-label text-[11px] uppercase tracking-[0.14em]" style={st(4)}>
          <span className="truncate">{night.venue ?? ''}</span>
          {night.rating !== null && <span className="shrink-0 bg-ritual-red px-2 py-1 text-ritual-bone">{night.rating}/5</span>}
        </div>
      </div>
    </div>
  )
}

function Venues({ d }: { d: WrappedSlidesInput }) {
  const max = Math.max(1, ...d.topVenues.map(([, c]) => c))
  return (
    <div className="absolute inset-0">
      <Backdrop />
      <Ghost>{d.uniqueVenues}</Ghost>
      <Frame className="justify-center">
        <Eyebrow>Recorriste</Eyebrow>
        <CountUp value={d.uniqueVenues} className="wrp-in block font-display text-[min(10rem,28cqh)] leading-[0.85] text-ritual-bone" />
        <p className="wrp-in font-label text-sm tracking-[0.2em] uppercase text-ritual-bone/80 mt-2" style={st(2)}>
          {plural(d.uniqueVenues, 'sede distinta', 'sedes distintas')}
        </p>
        <ol className="mt-5 space-y-2.5">
          {d.topVenues.slice(0, 3).map(([name, count], n) => (
            <li key={name}>
              <div className="wrp-in flex justify-between gap-3 font-label text-[11px] uppercase tracking-[0.12em] text-ritual-bone" style={st(3 + n)}>
                <span className="truncate">{name}</span>
                <span className="shrink-0 text-ritual-gray-light-3">{count}×</span>
              </div>
              <div className="mt-1 h-1.5 bg-ritual-bone/15">
                <div className="wrp-grow h-full bg-ritual-red" style={{ ...st(3 + n), width: `${(count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ol>
      </Frame>
    </div>
  )
}

function formatCurrencyAmount(amount: number, currency: string): string {
  if (currency === 'ARS') return formatARS(amount)
  return `${new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(amount)} ${currency}`
}

function Expenses({ d }: { d: WrappedSlidesInput }) {
  const totals = d.spentThisYear
  const single = totals.length === 1 ? totals[0] : null
  const perShow = single && d.showCount > 0 ? Math.round(single.total / d.showCount) : 0
  return (
    <div className="absolute inset-0 bg-ritual-red text-ritual-bone overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-ritual-red via-ritual-red to-ritual-red-dark" aria-hidden="true" />
      <div className="absolute inset-0 opacity-60" style={{ backgroundImage: IRON, backgroundSize: '160px' }} aria-hidden="true" />
      <Frame className="justify-center">
        <p className="wrp-in font-label text-[11px] tracking-[0.3em] uppercase" style={st(0)}>Lo que gastaste en {d.selectedYear}</p>
        {totals.length === 0 && (
          <CountUp value={0} duration={1600} format="ars" className="wrp-in block font-display text-[4.6rem] leading-[0.95] mt-3 break-words" />
        )}
        {single && single.currency === 'ARS' && (
          <CountUp value={single.total} duration={1600} format="ars" className="wrp-in block font-display text-[4.6rem] leading-[0.95] mt-3 break-words" />
        )}
        {single && single.currency !== 'ARS' && (
          <p className="wrp-in block font-display text-[4.6rem] leading-[0.95] mt-3 break-words" style={st(1)}>
            {formatCurrencyAmount(single.total, single.currency)}
          </p>
        )}
        {totals.length > 1 && (
          <div className="wrp-in mt-3 space-y-1" style={st(1)}>
            {totals.map((item) => (
              <p key={item.currency} className="font-display text-[3.2rem] leading-[0.95] break-words">
                {formatCurrencyAmount(item.total, item.currency)}
              </p>
            ))}
          </div>
        )}
        {single && perShow > 0 && (
          <p className="wrp-in mt-5 font-label text-xs uppercase tracking-[0.18em] text-ritual-bone/90" style={st(2)}>
            {formatCurrencyAmount(perShow, single.currency)} por show en promedio
          </p>
        )}
        <div className="wrp-grow mt-6 h-1 w-full bg-ritual-bone/80" style={st(3)} />
      </Frame>
    </div>
  )
}

function Closing({ d }: { d: WrappedSlidesInput }) {
  const photos = d.topArtists.filter((a) => a.image).slice(0, 4)
  return (
    <div className="absolute inset-0">
      <Backdrop />
      {photos.length > 0 && (
        <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 opacity-45" aria-hidden="true">
          {photos.map((a, n) => (
            <div key={a.name} className="wrp-in relative overflow-hidden" style={st(n)}>
              <FallbackImage src={a.image!} alt="" fill sizes="190px" className="object-cover wrp-push" />
            </div>
          ))}
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-ritual-bg via-ritual-bg/60 to-ritual-bg/40" aria-hidden="true" />
      <Frame className="justify-center items-center text-center">
        <p className="wrp-in font-display text-7xl uppercase leading-none text-ritual-bone" style={st(0)}>Ritual</p>
        <div className="wrp-grow my-4 h-1 w-20 bg-ritual-red" style={st(1)} />
        <p className="wrp-in font-label text-xs tracking-[0.18em] uppercase text-ritual-bone/85" style={st(2)}>Nos vemos el año que viene.</p>
      </Frame>
    </div>
  )
}

export function buildWrappedSlides(d: WrappedSlidesInput): WrappedSlide[] {
  const slides: WrappedSlide[] = [
    { kind: 'cover', content: <Cover d={d} /> },
    { kind: 'shows', content: <Shows d={d} /> },
  ]
  if (d.topArtists.length > 0) slides.push({ kind: 'artist', content: <TopArtist d={d} /> })
  if (d.bestNight) slides.push({ kind: 'bestNight', content: <BestNight d={d} /> })
  slides.push({ kind: 'venues', content: <Venues d={d} /> })
  slides.push({ kind: 'expenses', content: <Expenses d={d} /> })
  slides.push({ kind: 'closing', content: <Closing d={d} /> })
  return slides
}
