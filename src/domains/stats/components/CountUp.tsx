'use client'

import { useEffect, useState } from 'react'
import { countUpValue } from '@/src/domains/stats/wrapped-motion'
import { useReducedMotion } from './useReducedMotion'

interface CountUpProps {
  value: number
  /** Animation length in ms. */
  duration?: number
  /** Plain integer or Argentine pesos. A string, not a function, so a Server Component can pass it. */
  format?: 'number' | 'ars'
  className?: string
}

/** Number that counts up to `value` on mount; shows the final value at once under reduced motion. */
function render(n: number, format: 'number' | 'ars') {
  return format === 'ars' ? `$${n.toLocaleString('es-AR', { maximumFractionDigits: 0 })}` : String(n)
}

export function CountUp({ value, duration = 1400, format = 'number', className }: CountUpProps) {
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
    <span className={className} aria-label={render(value, format)}>
      <span aria-hidden="true">{render(reduced ? value : current, format)}</span>
    </span>
  )
}
