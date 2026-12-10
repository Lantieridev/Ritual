'use client'

import { useEffect, useRef, useState } from 'react'

const MOBILE_TEXTURE_PX = 560
const POSTER_HOLD_MS = 6000

function withPx(params: URLSearchParams, px: number | undefined): string {
  const next = new URLSearchParams(params)
  if (px !== undefined) next.set('px', String(px))
  return next.toString()
}

interface TicketEmbedProps {
  material?: 'hierro' | 'papel'
  artistLine1: string
  artistLine2?: string
  venue: string
  address?: string
  when: string
  seat?: string
  seatShort?: string
  date: string
  rz?: number
  zoom?: number
  /** Render without the dark page backdrop so the ticket can float over a photo. */
  transparent?: boolean
  className?: string
  title?: string
}

/**
 * El talón 3D del handoff de diseño (three.js procedural, ver
 * ticket-hierro.html/ticket-papel.html en public/tickets/). three.js está
 * auto-alojado en public/tickets/vendor/ (no unpkg): el CSP de la app
 * (script-src 'self') bloqueaba silenciosamente el import map cuando
 * apuntaba a unpkg.com, dejando el ticket vacío sin ningún error visible.
 * Vive como iframe same-origin a propósito: portarlo a un componente React
 * con three.js de npm es trabajo aparte (ver tarea de sistema de diseño).
 */
export function TicketEmbed({
  material = 'hierro',
  artistLine1,
  artistLine2,
  venue,
  address,
  when,
  seat,
  seatShort,
  date,
  rz,
  zoom,
  transparent = false,
  className = '',
  title = 'Entrada',
}: TicketEmbedProps) {
  const params = new URLSearchParams({ a1: artistLine1, venue, when, date })
  if (artistLine2) params.set('a2', artistLine2)
  if (address) params.set('addr', address)
  if (seat) params.set('seat', seat)
  if (seatShort) params.set('seatS', seatShort)
  if (rz !== undefined) params.set('rz', String(rz))
  if (zoom !== undefined) params.set('zoom', String(zoom))
  if (transparent) params.set('bg', 'transparent')


  /*
   * El iframe genera ~14 s de CPU de texturas procedurales (ruido por píxel,
   * en el hilo principal) y es del mismo origen, así que congela la página
   * entera —y la navegación siguiente—. Por eso el objeto 3D es opcional:
   * mientras no se activa se muestra un talón liviano (HTML/CSS) y el iframe
   * recibe `src` sólo cuando se cumplen las tres condiciones:
   *  1. es visible de verdad (un elemento con display:none nunca intersecta),
   *  2. la página ya terminó de cargar (`load`),
   *  3. la persona lo pidió (puntero/foco/toque) o el equipo es holgado y
   *     está ocioso (>= 8 núcleos, sin ahorro de datos ni movimiento reducido).
   */
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined')
  const [loaded, setLoaded] = useState(false)
  const [engaged, setEngaged] = useState(false)
  const [showPoster, setShowPoster] = useState(true)
  const active = visible && loaded && engaged

  useEffect(() => {
    const frame = frameRef.current
    if (!frame || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        observer.disconnect()
        setVisible(true)
      }
    })
    observer.observe(frame)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const onLoad = () => setLoaded(true)
    if (document.readyState === 'complete') {
      const id = window.setTimeout(onLoad, 0)
      return () => window.clearTimeout(id)
    }
    window.addEventListener('load', onLoad, { once: true })
    return () => window.removeEventListener('load', onLoad)
  }, [])

  useEffect(() => {
    if (!visible || !loaded || engaged) return
    const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number }
    const roomy =
      (nav.hardwareConcurrency ?? 0) >= 8 &&
      (nav.deviceMemory ?? 8) >= 8 &&
      !nav.connection?.saveData &&
      !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!roomy) return
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1500))
    const id = idle(() => setEngaged(true))
    return () => {
      if (window.cancelIdleCallback) window.cancelIdleCallback(id)
      else window.clearTimeout(id)
    }
  }, [visible, loaded, engaged])

  // Keep the poster until the 3D bake had time to paint, then drop it.
  useEffect(() => {
    if (!active) return
    const id = window.setTimeout(() => setShowPoster(false), POSTER_HOLD_MS)
    return () => window.clearTimeout(id)
  }, [active])

  const engage = () => setEngaged(true)

  return (
    <>
      {/*
       * El objeto 3D es un iframe sin alternativa operable por teclado ni
       * anunciable por lector de pantalla (ver tarea de accesibilidad) —
       * este resumen en texto plano es el contenido real de la entrada,
       * no decorativo, para que esa información no dependa del canvas.
       */}
      <p className="sr-only">
        {title}: {artistLine1}
        {artistLine2 ? ` ${artistLine2}` : ''} — {venue}
        {address ? `, ${address}` : ''}. {when}.{seat ? ` ${seat}.` : ''}
      </p>
      <div
        className={`relative ${className}`}
        onPointerEnter={engage}
        onPointerDown={engage}
        onFocusCapture={engage}
      >
        {showPoster && (
          <div
            aria-hidden="true"
            data-testid="ticket-poster"
            className="absolute inset-0 flex items-center justify-center"
          >
            <div className="flex aspect-[62/152] h-full max-h-full flex-col justify-between rounded-[3%] border border-ritual-gray-mid-2/40 bg-gradient-to-b from-[#3a3a3e] to-[#1c1c20] p-[8%] text-ritual-bone shadow-2xl">
              <div className="space-y-2">
                <p className="font-label text-ritual-micro tracking-[0.22em] uppercase text-ritual-gray-text">
                  RITUAL · {material.toUpperCase()}
                </p>
                <p className="font-display text-[clamp(18px,3.4vw,40px)] leading-[0.92] uppercase">
                  {artistLine1}
                  {artistLine2 ? ` ${artistLine2}` : ''}
                </p>
              </div>
              <div className="my-auto space-y-3 py-3">
                <div
                  data-ticket-perforation
                  className="border-t border-dashed border-ritual-gray-mid-2/40"
                />
                <div className="space-y-1 font-label text-ritual-micro tracking-[0.14em] uppercase">
                  {(seat || seatShort) && (
                    <p className="text-ritual-bone/90">{seat ?? seatShort}</p>
                  )}
                  <p className="font-mono text-[11px] tracking-[0.18em] text-ritual-gray-text">
                    {date}
                  </p>
                </div>
                <div className="border-t border-dashed border-ritual-gray-mid-2/40" />
              </div>
              <div className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text">
                <p className="text-ritual-bone/80">{venue}</p>
                <p className="mt-1">{when}</p>
              </div>
            </div>
          </div>
        )}
        <iframe
          ref={frameRef}
          src={active ? `/tickets/ticket-${material}.html?${withPx(params, active && window.innerWidth < 768 ? MOBILE_TEXTURE_PX : undefined)}` : undefined}
          title={title}
          aria-hidden="true"
          tabIndex={-1}
          className="h-full w-full"
          style={{ border: 'none', background: 'transparent' }}
          loading="lazy"
        />
      </div>
    </>
  )
}
