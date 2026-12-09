'use client'

import { useCallback, useEffect, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { EventWithRelations } from '@/src/core/types'
import { useDictionary, interpolate } from '@/src/core/i18n'

interface FeaturedHeroSliderProps {
  events: EventWithRelations[]
  renderSlide: (event: EventWithRelations) => ReactNode
  autoAdvanceMs?: number
}

export function FeaturedHeroSlider({
  events,
  renderSlide,
  autoAdvanceMs = 6000,
}: FeaturedHeroSliderProps) {
  const dict = useDictionary()
  const sliderCopy = dict.layout.heroSlider
  const [index, setIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [isHovering, setIsHovering] = useState(false)
  const [hasFocus, setHasFocus] = useState(false)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  )

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const total = events.length
  const safeIndex = total > 0 ? index % total : 0

  const goPrev = useCallback(() => {
    if (total <= 1) return
    setIndex((prev) => (prev - 1 + total) % total)
  }, [total])

  const goNext = useCallback(() => {
    if (total <= 1) return
    setIndex((prev) => (prev + 1) % total)
  }, [total])

  const effectivelyPaused = isPaused || isHovering || hasFocus || prefersReducedMotion

  useEffect(() => {
    if (total <= 1 || effectivelyPaused) return
    const timer = window.setInterval(goNext, autoAdvanceMs)
    return () => window.clearInterval(timer)
  }, [total, effectivelyPaused, autoAdvanceMs, goNext])

  const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      goPrev()
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      goNext()
    }
  }

  if (total === 0) return null
  if (total === 1) return <>{renderSlide(events[0])}</>

  const activeEvent = events[safeIndex]

  return (
    <section
      role="region"
      aria-roledescription="carousel"
      aria-label={sliderCopy.regionLabel}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
      onFocus={() => setHasFocus(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setHasFocus(false)
        }
      }}
      onKeyDown={handleKeyDown}
      className="relative"
    >
      <div aria-live="polite" className="sr-only">
        {interpolate(sliderCopy.slideOf, {
          current: String(safeIndex + 1),
          total: String(total),
        })}
      </div>

      {renderSlide(activeEvent)}

      {/* Visible, keyboard-accessible slider controls */}
      <div className="absolute bottom-4 right-4 z-30 flex items-center gap-2 rounded-full bg-ritual-bg/80 px-3 py-1.5 backdrop-blur-sm border border-ritual-border-subtle">
        <button
          type="button"
          onClick={goPrev}
          aria-label={sliderCopy.previous}
          className="px-2 py-1 text-xs font-label uppercase text-ritual-bone hover:text-ritual-red-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-ritual-bone"
        >
          ‹
        </button>

        <div className="flex items-center gap-1.5">
          {events.map((ev, i) => {
            const active = i === safeIndex
            return (
              <button
                key={ev.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={interpolate(sliderCopy.goToSlide, { index: String(i + 1) })}
                aria-current={active ? 'true' : undefined}
                className={`h-2 rounded-full transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-ritual-bone ${
                  active ? 'w-5 bg-ritual-red-hover' : 'w-2 bg-ritual-gray-light-2/60 hover:bg-ritual-bone'
                }`}
              />
            )
          })}
        </div>

        <button
          type="button"
          onClick={goNext}
          aria-label={sliderCopy.next}
          className="px-2 py-1 text-xs font-label uppercase text-ritual-bone hover:text-ritual-red-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-ritual-bone"
        >
          ›
        </button>

        <button
          type="button"
          onClick={() => setIsPaused((p) => !p)}
          aria-label={isPaused ? sliderCopy.play : sliderCopy.pause}
          aria-pressed={isPaused}
          className="ml-1 px-2 py-1 text-[11px] font-label uppercase text-ritual-gray-light-3 hover:text-ritual-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-ritual-bone"
        >
          {isPaused ? '▶' : '❚❚'}
        </button>
      </div>
    </section>
  )
}
