// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { HeroDraftTicket } from './HeroDraftTicket'

describe('HeroDraftTicket', () => {
  it('renders an outline draft ticket with headliner, venue, and date', () => {
    render(
      <HeroDraftTicket
        headliner="Bandalos Chinos"
        venue="Estadio Obras"
        dateLabel="sábado, 15 de agosto"
      />
    )
    expect(screen.getByTestId('hero-draft-ticket')).toBeInTheDocument()
    expect(screen.getByText('Bandalos Chinos')).toBeInTheDocument()
    expect(screen.getByText('Estadio Obras')).toBeInTheDocument()
    expect(screen.getByText('sábado, 15 de agosto')).toBeInTheDocument()
    expect(screen.getByText(/Sin entrada aún/i)).toBeInTheDocument()
  })
})
