// @vitest-environment jsdom
import * as React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { FeaturedEventsManager } from './FeaturedEventsManager'

vi.mock('@/app/admin/destacados/actions', () => ({
  addFeaturedEventAction: vi.fn(async () => {}),
  toggleFeaturedEventAction: vi.fn(async () => {}),
  updateFeaturedOrderAction: vi.fn(async () => {}),
}))

describe('FeaturedEventsManager', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders candidate options and default display order', () => {
    render(
      <FeaturedEventsManager
        items={[]}
        candidates={[
          { id: 'ev-1', name: 'Radiohead', date: '2026-10-15T20:00:00Z' },
        ]}
      />
    )

    expect(screen.getByLabelText('Evento')).toBeTruthy()
    expect(screen.getByText('Radiohead (2026-10-15)')).toBeTruthy()
    const orderInput = screen.getByLabelText('Orden') as HTMLInputElement
    expect(orderInput.defaultValue).toBe('1')
  })
})
