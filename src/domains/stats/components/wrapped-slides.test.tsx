// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { buildWrappedSlides } from '@/src/domains/stats/components/wrapped-slides'

describe('buildWrappedSlides — Expenses slide multi-currency (#304)', () => {
  it('renders multiple currencies separately without mixing them into ARS', () => {
    const slides = buildWrappedSlides({
      selectedYear: 2026,
      showCount: 2,
      uniqueVenues: 2,
      spentThisYear: [
        { currency: 'ARS', total: 50000 },
        { currency: 'USD', total: 100 },
      ],
      topArtists: [],
      topVenues: [],
      bestNight: null,
    })

    const expensesSlide = slides.find((s) => s.kind === 'expenses')
    expect(expensesSlide).toBeDefined()

    render(<div>{expensesSlide!.content}</div>)

    expect(screen.getByText(/50\.000/)).toBeInTheDocument()
    expect(screen.getByText(/USD/)).toBeInTheDocument()
    expect(screen.queryByText(/50\.100/)).not.toBeInTheDocument()
  })
})
