// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Footer } from '@/src/core/components/layout/Footer'

describe('Footer', () => {
  it('renders the current year in the copyright line', () => {
    render(<Footer />)
    expect(screen.getByText(new RegExp(String(new Date().getFullYear())))).toBeInTheDocument()
  })

  it('renders links to search and the collection', () => {
    render(<Footer />)
    expect(screen.getByRole('link', { name: 'Buscar' })).toHaveAttribute('href', '/buscar')
    expect(screen.getByRole('link', { name: 'Archivo' })).toHaveAttribute('href', '/coleccion')
  })

  it('links to the author on Instagram, LinkedIn and GitHub in a new tab', () => {
    render(<Footer />)
    const expected = {
      Instagram: 'https://www.instagram.com/martin.lantieri/',
      LinkedIn: 'https://www.linkedin.com/in/martin-lantieri/',
      GitHub: 'https://github.com/Lantieridev',
    }
    for (const [name, href] of Object.entries(expected)) {
      const link = screen.getByRole('link', { name })
      expect(link).toHaveAttribute('href', href)
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    }
  })

  it('credits the author next to the copyright', () => {
    render(<Footer />)
    expect(screen.getByText(/Martín Lantieri/)).toBeInTheDocument()
  })
})
