'use client'

import { useEffect, useRef, useState } from 'react'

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

  const src = `/tickets/ticket-${material}.html?${params.toString()}`

  /*
   * El iframe genera ~14 s de CPU de texturas procedurales (ruido por píxel,
   * en el hilo principal) y es del mismo origen, así que congela la página
   * entera —y la navegación siguiente—. Con `loading="lazy"` el navegador lo
   * cargaba igual dentro de columnas `hidden` (mobile), donde nadie lo ve.
   * Se le asigna `src` sólo cuando es visible de verdad (un elemento con
   * display:none nunca intersecta) y recién después del evento `load` de la
   * página, para no retrasarlo.
   */
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [active, setActive] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const frame = frameRef.current
    if (!frame || typeof IntersectionObserver === 'undefined') return
    let cancelled = false
    const activate = () => {
      if (cancelled) return
      if (document.readyState === 'complete') setActive(true)
      else window.addEventListener('load', () => !cancelled && setActive(true), { once: true })
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        observer.disconnect()
        activate()
      }
    })
    observer.observe(frame)
    return () => {
      cancelled = true
      observer.disconnect()
    }
  }, [])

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
      <iframe
        ref={frameRef}
        src={active ? src : undefined}
        title={title}
        aria-hidden="true"
        tabIndex={-1}
        className={className}
        style={{ border: 'none', background: 'transparent' }}
        loading="lazy"
      />
    </>
  )
}
