// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { CountUp } from './CountUp'

afterEach(() => vi.restoreAllMocks())

function media(matches: boolean) {
  window.matchMedia = vi.fn().mockReturnValue({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() }) as never
}

describe('CountUp', () => {
  it('shows the final value at once under reduced motion', () => {
    media(true)
    render(<CountUp value={12} />)
    expect(screen.getByText('12')).toBeInTheDocument()
  })

  it('starts from zero and exposes the final value to assistive tech', () => {
    media(false)
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1)
    render(<CountUp value={12} format={(n) => `$${n}`} />)
    expect(screen.getByLabelText('$12')).toBeInTheDocument()
    expect(screen.getByText('$0')).toBeInTheDocument()
  })
})
