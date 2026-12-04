// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Poster, dateLines, initialLines, nameLines, posterTone } from './Poster'

afterEach(cleanup)

describe('nameLines', () => {
  it('stacks one word per line', () => {
    expect(nameLines('Las Pelotas')).toEqual(['Las', 'Pelotas'])
  })

  it('keeps long names within four lines', () => {
    const lines = nameLines('El Mató a un Policía Motorizado')
    expect(lines.length).toBeLessThanOrEqual(4)
    expect(lines.join(' ')).toBe('El Mató a un Policía Motorizado')
  })
})

describe('initialLines', () => {
  it('skips articles and connectors', () => {
    expect(initialLines('El Mató a un Policía Motorizado')).toEqual(['MP'])
    expect(initialLines('Ciro y los Persas')).toEqual(['CP'])
  })

  it('falls back to the first letter when every word is a connector', () => {
    expect(initialLines('La Y')).toEqual(['L'])
  })
})

describe('dateLines', () => {
  it('prints the calendar day of the show without shifting time zones', () => {
    expect(dateLines('2026-11-01')).toEqual(['01', 'NOV'])
    expect(dateLines('2026-03-14T23:30:00-03:00')).toEqual(['14', 'MAR'])
  })

  it('shows the same day as the page for a late show stored in UTC', () => {
    expect(dateLines('2026-11-23T00:00:00.000Z')).toEqual(['22', 'NOV'])
  })

  it('prints nothing for an unreadable date', () => {
    expect(dateLines('pronto')).toEqual([])
  })
})

describe('posterTone', () => {
  it('always gives the same artist the same ink', () => {
    expect(posterTone('Divididos')).toBe(posterTone('Divididos'))
  })

  it('varies across a collection', () => {
    const names = ['Divididos', 'Las Pelotas', 'Bandalos Chinos', 'Babasónicos', 'Conociendo Rusia', 'Ciro y los Persas']
    expect(new Set(names.map(posterTone)).size).toBeGreaterThan(1)
  })
})

describe('Poster', () => {
  it('prints each line and stays hidden from screen readers', () => {
    const { container } = render(<Poster lines={['14', 'NOV']} seed="Divididos" />)
    const poster = container.firstElementChild as HTMLElement

    expect(poster.getAttribute('aria-hidden')).toBe('true')
    expect(Array.from(poster.querySelectorAll('[data-poster-line]'), (line) => line.textContent)).toEqual(['14', 'NOV'])
  })

  it('stays dark behind overlaid headlines', () => {
    const { container } = render(<Poster lines={['MP']} seed="Divididos" backdrop />)
    expect((container.firstElementChild as HTMLElement).dataset.tone).toBe('backdrop')
  })

  it('renders an empty field when there is nothing to print', () => {
    const { container } = render(<Poster lines={[]} seed="x" />)
    expect(container.querySelectorAll('[data-poster-line]')).toHaveLength(0)
  })
})
