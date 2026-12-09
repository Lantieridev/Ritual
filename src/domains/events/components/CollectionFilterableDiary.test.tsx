// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { CollectionFilterableDiary } from './CollectionFilterableDiary'
import type { DiaryRow } from '../collection-diary'

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

const sampleRows: DiaryRow[] = [
  {
    id: '1',
    name: 'Radiohead',
    venue: 'Tecnópolis',
    year: 2018,
    rating: 5,
    href: '/events/1',
    type: 'recital',
    genres: ['Alternative Rock'],
  },
  {
    id: '2',
    name: 'Lollapalooza Argentina',
    venue: 'Hipódromo de San Isidro',
    year: 2024,
    rating: 4,
    href: '/events/2',
    type: 'festival',
    genres: ['Indie', 'Electronic'],
  },
  {
    id: '3',
    name: 'Charly García',
    venue: 'Teatro Colón',
    year: 2024,
    rating: 5,
    href: '/events/3',
    type: 'recital',
    genres: ['Rock Nacional'],
  },
]

describe('CollectionFilterableDiary', () => {
  it('renders a collapsible filter toggle button and all rows initially', () => {
    render(<CollectionFilterableDiary rows={sampleRows} view="lista" />)

    const toggle = screen.getByRole('button', { name: /filtrar/i })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText('Radiohead')).toBeInTheDocument()
    expect(screen.getByText('Lollapalooza Argentina')).toBeInTheDocument()
    expect(screen.getByText('Charly García')).toBeInTheDocument()
  })

  it('filters by year, type, and genre, and clears filters', () => {
    render(<CollectionFilterableDiary rows={sampleRows} view="lista" />)

    fireEvent.click(screen.getByRole('button', { name: /filtrar/i }))
    expect(screen.getByRole('button', { name: /filtrar/i })).toHaveAttribute('aria-expanded', 'true')

    // Filter by year 2024
    fireEvent.change(screen.getByLabelText(/año/i), { target: { value: '2024' } })
    expect(screen.queryByText('Radiohead')).not.toBeInTheDocument()
    expect(screen.getByText('Lollapalooza Argentina')).toBeInTheDocument()
    expect(screen.getByText('Charly García')).toBeInTheDocument()

    // Combine with type: festival
    fireEvent.click(screen.getByRole('button', { name: /festivales/i }))
    expect(screen.getByText('Lollapalooza Argentina')).toBeInTheDocument()
    expect(screen.queryByText('Charly García')).not.toBeInTheDocument()

    // Clear filters
    fireEvent.click(screen.getByRole('button', { name: /limpiar filtros/i }))
    expect(screen.getByText('Radiohead')).toBeInTheDocument()
    expect(screen.getByText('Charly García')).toBeInTheDocument()
  })

  it('shows empty state with clear button when no shows match', () => {
    render(<CollectionFilterableDiary rows={sampleRows} view="lista" />)

    fireEvent.click(screen.getByRole('button', { name: /filtrar/i }))
    fireEvent.change(screen.getByLabelText(/año/i), { target: { value: '2018' } })
    fireEvent.click(screen.getByRole('button', { name: /festivales/i }))

    expect(screen.getByText(/ningún show coincide/i)).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: /limpiar filtros/i })[0])
    expect(screen.getByText('Radiohead')).toBeInTheDocument()
  })
})
