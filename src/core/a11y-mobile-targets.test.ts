import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

/**
 * Issue #184 (WCAG 2.2 SC 2.5.8): no text under 11px and no interactive
 * control under 24x24 CSS px. Source-level guards keep the fix from regressing.
 */
const ROOT = path.resolve(__dirname, '../..')

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name)
    if (statSync(full).isDirectory()) walk(full, out)
    else if (/\.tsx$/.test(name) && !/\.test\.tsx$/.test(name)) out.push(full)
  }
  return out
}

const sources = [...walk(path.join(ROOT, 'src')), ...walk(path.join(ROOT, 'app'))]
const rel = (f: string) => path.relative(ROOT, f).replaceAll('\\', '/')

describe('minimum text size token (issue #184)', () => {
  it('defines --text-ritual-micro at 11px or more', () => {
    const css = readFileSync(path.join(ROOT, 'app/globals.css'), 'utf8')
    const match = css.match(/--text-ritual-micro:\s*(\d+(?:\.\d+)?)px/)
    expect(match).not.toBeNull()
    expect(Number(match![1])).toBeGreaterThanOrEqual(11)
  })

  it('has no arbitrary text-[Npx] below 11px in components', () => {
    const offenders: string[] = []
    for (const file of sources) {
      const text = readFileSync(file, 'utf8')
      for (const m of text.matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)) {
        if (Number(m[1]) < 11) offenders.push(`${rel(file)}: ${m[0]}`)
      }
    }
    expect(offenders).toEqual([])
  })
})

describe('minimum touch target size (issue #184)', () => {
  const read = (p: string) => readFileSync(path.join(ROOT, p), 'utf8')

  it('interactive StarRating buttons are at least 24x24', () => {
    expect(read('src/core/components/ui/StarRating.tsx')).toMatch(/min-h-6 min-w-6/)
  })

  it.each([
    'src/domains/events/components/RatingAndReviewForm.tsx',
    'src/domains/showmode/components/ShowModeSettingsForm.tsx',
  ])('the "Borrar" button in %s is at least 24x24', (file) => {
    const m = read(file).match(/className="([^"]*)"\s*>\s*Borrar/)
    expect(m).not.toBeNull()
    expect(m![1]).toMatch(/min-h-6/)
    expect(m![1]).toMatch(/min-w-6/)
  })

  it('footer links keep a 24px minimum height on desktop', () => {
    expect(read('src/core/components/layout/Footer.tsx')).toMatch(/md:min-h-6/)
  })
})
