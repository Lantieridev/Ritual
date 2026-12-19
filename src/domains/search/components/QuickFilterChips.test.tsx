// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { QuickFilterChips } from './QuickFilterChips'

const labels = {
  upcoming: 'Upcoming',
  thisMonth: 'This month',
  past: 'Past',
  city: 'City: {city}',
}

describe('QuickFilterChips', () => {
  it('renders date window chips and marks the active one', () => {
    render(<QuickFilterChips activeWindow="month" labels={labels} />)

    expect(screen.getByRole('link', { name: 'Upcoming' })).not.toHaveAttribute('aria-current')
    expect(screen.getByRole('link', { name: 'This month' })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByRole('link', { name: 'Past' })).not.toHaveAttribute('aria-current')
  })

  it('renders city chip from profileCity when no activeCity is set', () => {
    render(<QuickFilterChips activeWindow="upcoming" profileCity="Buenos Aires" labels={labels} />)

    const cityLink = screen.getByRole('link', { name: 'City: Buenos Aires' })
    expect(cityLink).not.toHaveAttribute('aria-current')
    expect(cityLink.getAttribute('href')).toContain('location=Buenos+Aires')
  })

  it('marks city chip active and clears location on click when activeCity is set', () => {
    render(<QuickFilterChips activeWindow="upcoming" activeCity="Córdoba" labels={labels} />)

    const cityLink = screen.getByRole('link', { name: 'City: Córdoba' })
    expect(cityLink).toHaveAttribute('aria-current', 'true')
    expect(cityLink.getAttribute('href')).not.toContain('location=')
  })
})
