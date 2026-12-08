// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import Loading from '@/app/loading'

describe('Loading', () => {
  it('renders without rounded classes and uses ritual design tokens', () => {
    const { container } = render(<Loading />)
    const html = container.innerHTML

    expect(html).not.toMatch(/rounded-/)
    expect(html).not.toMatch(/bg-white\//)
    expect(html).toMatch(/bg-ritual-/)
    expect(html).toMatch(/motion-reduce:animate-none/)
  })
})
