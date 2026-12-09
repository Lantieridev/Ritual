'use client'

import { trackEvent } from '@/src/core/analytics'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { routes } from '@/src/core/lib/routes'
import { clampIndex, shouldAutoAdvance, swipeDirection, SLIDE_DURATION_MS } from '@/src/domains/stats/wrapped-motion'
import { browserAudioContext, createAmbientPlayer, type AmbientPlayer } from '@/src/domains/stats/wrapped-audio'
import { useReducedMotion } from './useReducedMotion'

export interface WrappedSlide {
  kind: 'cover' | 'shows' | 'artist' | 'bestNight' | 'venues' | 'expenses' | 'closing'
  content: React.ReactNode
}

interface WrappedStoriesProps {
  slides: WrappedSlide[]
  /** `null` = visitante sin cuenta: no hay @usuario ni perfil al que ir. */
  handle: string | null
}

const CONTROL = 'min-h-11 min-w-11 inline-flex items-center justify-center font-label text-[11px] tracking-[0.1em] uppercase transition-colors disabled:opacity-30'
const PLACEHOLDER_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='

/**
 * Visor tipo "historia" para las placas de Wrapped: una a la vez, barra de
 * progreso animada arriba que además avanza sola (con pausa visible), tap en
 * los costados, swipe, flechas del teclado y música ambiental opcional que
 * solo suena si la persona la activa. Con `prefers-reduced-motion` nada se
 * mueve ni avanza solo. Un único visor sirve para mobile y escritorio.
 */
export function WrappedStories({ slides, handle }: WrappedStoriesProps) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [musicOn, setMusicOn] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<AmbientPlayer | null>(null)
  const touchRef = useRef<{ x: number; y: number } | null>(null)
  const swipedRef = useRef(false)
  const reduced = useReducedMotion()
  const total = slides.length

  const goTo = useCallback((next: number) => setIndex(clampIndex(next, total)), [total])
  const step = useCallback((delta: number) => setIndex((i) => clampIndex(i + delta, total)), [total])

  // Pausing freezes the running bar (animation-play-state) instead of resetting it.
  const timed = shouldAutoAdvance({ index, total, paused: false, reducedMotion: reduced })

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null
      if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return
      if (e.key === 'ArrowRight') step(1)
      if (e.key === 'ArrowLeft') step(-1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [step])

  useEffect(() => {
    const onHide = () => {
      if (document.hidden) {
        playerRef.current?.stop()
        setMusicOn(false)
      }
    }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      playerRef.current?.dispose()
      playerRef.current = null
    }
  }, [])

  async function toggleMusic() {
    if (musicOn) {
      playerRef.current?.stop()
      setMusicOn(false)
      return
    }
    playerRef.current ??= createAmbientPlayer(browserAudioContext)
    try {
      await playerRef.current.start()
      setMusicOn(playerRef.current.playing)
    } catch {
      setMusicOn(false)
    }
  }

  function onPointerDown(e: React.PointerEvent) {
    touchRef.current = { x: e.clientX, y: e.clientY }
    swipedRef.current = false
  }

  function onPointerUp(e: React.PointerEvent) {
    const start = touchRef.current
    touchRef.current = null
    if (!start) return
    const dir = swipeDirection(e.clientX - start.x, e.clientY - start.y)
    if (dir !== 0) {
      swipedRef.current = true
      step(dir)
    }
  }

  function tap(delta: number) {
    // A swipe also ends with a click on the tap zone under the finger: ignore it.
    if (swipedRef.current) {
      swipedRef.current = false
      return
    }
    step(delta)
  }

  async function handleExport() {
    if (!cardRef.current || isExporting) return
    try {
      setIsExporting(true)
      setExportError(null)
      const { toPng } = await import('html-to-image')
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        imagePlaceholder: PLACEHOLDER_PIXEL,
        filter: (node) => !(node instanceof HTMLElement && node.dataset.noExport === 'true'),
      })
      const link = document.createElement('a')
      link.download = `ritual-wrapped-${handle ?? 'demo'}-placa-${index + 1}.png`
      link.href = dataUrl
      link.click()
      trackEvent('wrapped_downloaded', { slide: index + 1 })
    } catch (err) {
      console.error('Error al exportar la placa como imagen:', err)
      setExportError('No se pudo descargar la imagen. Probá de nuevo.')
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div
      ref={cardRef}
      className="relative mx-auto w-full max-w-sm [container-type:size] h-[max(24rem,calc(100svh-var(--ritual-mobile-clearance)-13rem))] sm:h-[min(42.7rem,calc(100svh-17rem))] bg-ritual-panel border border-ritual-border overflow-hidden select-none touch-pan-y"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      role="group"
      aria-roledescription="carousel"
      aria-label="Tu Wrapped, en placas"
    >
      {/* Contenido de la placa activa: se remonta en cada cambio y repite su entrada */}
      <div key={index} className="wrp-plate absolute inset-0">
        {slides[index].content}
      </div>

      {/* Barra de progreso: el tramo activo se llena y, jugando, pasa a la siguiente placa */}
      <div data-no-export="true" className="absolute top-3 left-3 right-3 z-20 flex gap-1">
        {slides.map((_, i) => (
          <div key={i} className="flex-1 h-[3px] bg-ritual-bone/25 overflow-hidden">
            {i < index || (i === index && !timed) ? (
              <div className="h-full w-full bg-ritual-bone" />
            ) : i === index ? (
              <div
                                data-testid="wrapped-progress"
                className="wrp-progress h-full w-full bg-ritual-bone"
                style={{ '--wrp-duration': `${SLIDE_DURATION_MS}ms`, '--wrp-state': paused ? 'paused' : 'running' } as React.CSSProperties}
                onAnimationEnd={() => step(1)}
              />
            ) : null}
          </div>
        ))}
      </div>
      <p className="absolute top-6 left-3 z-20 font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-bone/80">{handle ? `@${handle}` : 'Demo'}</p>
      <p className="sr-only" aria-live="polite">Placa {index + 1} de {total}</p>

      {/* Controles superiores: pausa y música */}
      <div data-no-export="true" className="absolute top-5 right-1 z-30 flex">
        {!reduced && (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Reanudar' : 'Pausar'}
            aria-pressed={paused}
            className={`${CONTROL} text-ritual-bone hover:text-ritual-red-hover`}
          >
            {paused ? '▶' : '❚❚'}
          </button>
        )}
        <button
          type="button"
          onClick={toggleMusic}
          aria-label={musicOn ? 'Silenciar música' : 'Activar música'}
          aria-pressed={musicOn}
          className={`${CONTROL} gap-1.5 px-2 ${musicOn ? 'text-ritual-red-hover' : 'text-ritual-bone'} hover:text-ritual-red-hover`}
        >
          <span aria-hidden="true">♪</span>
          <span>{musicOn ? 'On' : 'Off'}</span>
        </button>
      </div>

      {/* Zonas de tap a los costados (entre los controles de arriba y de abajo) */}
      <button
        type="button"
        onClick={() => tap(-1)}
        disabled={index === 0}
        aria-label="Placa anterior"
        data-no-export="true"
        className="absolute left-0 top-14 bottom-16 w-1/3 z-10 disabled:cursor-default"
      />
      <button
        type="button"
        onClick={() => tap(1)}
        disabled={index === total - 1}
        aria-label="Placa siguiente"
        data-no-export="true"
        className="absolute right-0 top-14 bottom-16 w-1/3 z-10 disabled:cursor-default"
      />

      <div data-no-export="true" className="absolute bottom-0 left-0 right-0 z-20 flex items-center justify-between gap-1 px-1 py-1 bg-gradient-to-t from-ritual-bg/90 to-transparent">
        <button
          type="button"
          onClick={() => goTo(index - 1)}
          disabled={index === 0}
          aria-label="Anterior"
          className={`${CONTROL} text-base text-ritual-bone`}
        >
          ←
        </button>
        <div className="flex items-center gap-1">
          {handle && (
            <Link href={routes.profile} className={`${CONTROL} px-3 text-ritual-bone/80 hover:text-ritual-red-hover`}>
              Ver perfil
            </Link>
          )}
          <button
            type="button"
            onClick={handleExport}
            disabled={isExporting}
            className={`${CONTROL} px-4 bg-ritual-bone text-ritual-bg hover:bg-ritual-red-hover hover:text-ritual-bone`}
          >
            {isExporting ? 'Guardando...' : 'Descargar'}
          </button>
        </div>
        <button
          type="button"
          onClick={() => goTo(index + 1)}
          disabled={index === total - 1}
          aria-label="Siguiente"
          className={`${CONTROL} text-base text-ritual-bone`}
        >
          →
        </button>
      </div>
      {exportError && (
        <p
          role="alert"
          data-no-export="true"
          className="absolute bottom-14 left-3 right-3 z-30 text-center font-label text-ritual-micro tracking-[0.06em] text-red-400"
        >
          {exportError}
        </p>
      )}
    </div>
  )
}
