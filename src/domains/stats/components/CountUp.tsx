'use client'

import { useEffect, useState } from 'react'
import { countUpValue } from '@/src/domains/stats/wrapped-motion'
import { useReducedMotion } from './useReducedMotion'

interface CountUpProps {
  value: number
  /** Animation length in ms. */
  duration?: number
  /** Formats the running value, e.g. as pesos. */
  format?: (n: number) => string
  className?: string
}

/** Number that counts up to `value` on mount; shows the final value at once under reduced motion. */
export function CountUp({ value, duration = 1400, format = (n) => String(n), className }: CountUpProps) {
  const reduced = useReducedMotion()
  const [current, setCurrent] = useState(0)

  useEffect(() => {
    if (reduced) return
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      setCurrent(countUpValue(value, now - start, duration))
      if (now - start < duration) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration, reduced])

  return (
    <span className={className} aria-label={format(value)}>
      <span aria-hidden="true">{format(reduced ? value : current)}</span>
    </span>
  )
}
