/**
 * Typographic street poster generated from the show's own data. It is the base
 * layer behind every picture: a photo covers it, and when there is none (or it
 * fails) the poster is what remains. Decorative: pages state the same facts in
 * real text.
 */

import { toDateOnly } from '@/src/core/lib/dates'

const CONNECTORS = new Set(['a', 'al', 'and', 'de', 'del', 'el', 'en', 'la', 'las', 'los', 'the', 'un', 'una', 'y'])
const MONTHS = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC']
const MAX_LINES = 4

const TONES = {
  paper: 'bg-ritual-paper text-ritual-paper-ink',
  red: 'bg-ritual-red text-ritual-white',
  ink: 'bg-ritual-surface-high text-ritual-bone',
  backdrop: 'bg-ritual-surface text-ritual-red-dark',
} as const

export type PosterTone = keyof typeof TONES

const TILE_TONES: PosterTone[] = ['paper', 'red', 'ink']

export function posterTone(seed: string): PosterTone {
  let hash = 0
  for (const char of seed) hash = (hash * 31 + char.codePointAt(0)!) >>> 0
  return TILE_TONES[hash % TILE_TONES.length]
}

/** One word per line; the shortest neighbours join until it fits. */
export function nameLines(name: string): string[] {
  const lines = name.trim().split(/\s+/).filter(Boolean)
  while (lines.length > MAX_LINES) {
    let shortest = 0
    for (let i = 1; i < lines.length - 1; i++) {
      if (lines[i].length + lines[i + 1].length < lines[shortest].length + lines[shortest + 1].length) shortest = i
    }
    lines.splice(shortest, 2, `${lines[shortest]} ${lines[shortest + 1]}`)
  }
  return lines
}

export function initialLines(name: string): string[] {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const meaningful = words.filter((word) => !CONNECTORS.has(word.toLowerCase()))
  const initials = (meaningful.length ? meaningful.slice(0, 2) : words.slice(0, 1))
    .map((word) => word[0].toUpperCase())
    .join('')
  return initials ? [initials] : []
}

/** Day and month on the app's calendar, so it matches the date the page prints. */
export function dateLines(date: string): string[] {
  const [, month, day] = /^\d{4}-(\d{2})-(\d{2})/.exec(toDateOnly(date)) ?? []
  const label = MONTHS[Number(month) - 1]
  return day && label ? [day, label] : []
}

/** Largest size at which the longest line and the whole stack both fit. */
function fontSize(lines: string[], width: number, height: number): string {
  const longest = Math.max(1, ...lines.map((line) => line.length))
  const byWidth = (width / (longest * 0.55)).toFixed(1)
  const byHeight = (height / (Math.max(1, lines.length) * 0.92)).toFixed(1)
  return `min(${byWidth}cqw, ${byHeight}cqh)`
}

interface PosterProps {
  lines: string[]
  /** Picks the ink, so an artist keeps the same poster everywhere. */
  seed: string
  /** Dark, right-aligned version for heroes with a headline on top. */
  backdrop?: boolean
}

export function Poster({ lines, seed, backdrop = false }: PosterProps) {
  const tone = backdrop ? 'backdrop' : posterTone(seed)
  // Initials sit centred with air around them: they also fill round avatars.
  const initials = lines.length === 1 && lines[0].length <= 2
  // Heroes lose their top edge to the navigation bar, hence the shorter stack.
  const size = backdrop ? fontSize(lines, 90, 64) : initials ? fontSize(lines, 56, 60) : fontSize(lines, 90, 82)
  const align = backdrop
    ? 'justify-center items-end pt-[6cqh] pr-[4cqw]'
    : initials
      ? 'justify-center items-center'
      : 'justify-center items-start pl-[5cqw]'

  return (
    <div
      aria-hidden="true"
      data-tone={tone}
      className={`absolute inset-0 overflow-hidden select-none ${TONES[tone]}`}
      style={{ containerType: 'size' }}
    >
      <div
        className={`flex h-full w-full flex-col font-display uppercase leading-[0.92] ${align}`}
        style={{ fontSize: size }}
      >
        {lines.map((line, index) => (
          <span key={index} data-poster-line className="whitespace-nowrap">
            {line}
          </span>
        ))}
      </div>
    </div>
  )
}
