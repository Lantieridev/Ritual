import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

// The 3D ticket pages are static HTML. This reads the second artist line's
// default expression from each page and evaluates it against a query string,
// so a band with a one-line name never inherits the sample band's second line.
function secondLineFor(page: string, query: string): string {
  const html = readFileSync(path.join(process.cwd(), 'public', 'tickets', page), 'utf8')
  const match = html.match(/^\s*a2:\s*(.+),\s*$/m)
  if (!match) throw new Error(`a2 default not found in ${page}`)
  const Q = new URLSearchParams(query)
  return new Function('Q', `return (${match[1]})`)(Q)
}

describe.each(['ticket-hierro.html', 'ticket-papel.html'])('%s second artist line', (page) => {
  it('stays empty when the artist fits on one line', () => {
    expect(secondLineFor(page, 'a1=BANDALOS+CHINOS')).toBe('')
  })

  it('uses the given second line', () => {
    expect(secondLineFor(page, 'a1=LOS+FUNDAMENTALISTAS&a2=DEL+AIRE')).toBe('DEL AIRE')
  })

  it('keeps the sample band when the page is opened without parameters', () => {
    expect(secondLineFor(page, '')).toBe('DEL AIRE ACONDICIONADO')
  })
})
