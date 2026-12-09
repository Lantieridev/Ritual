// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SkipLink, SKIP_TARGET_ID } from './SkipLink'

describe('SkipLink', () => {
  it('points at the page content and shows up on focus', () => {
    render(<SkipLink />)

    const link = screen.getByRole('link', { name: 'Saltar al contenido' })
    expect(link.getAttribute('href')).toBe(`#${SKIP_TARGET_ID}`)
    expect(link.className).toContain('focus:not-sr-only')
  })
})
