// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { GuestHero } from '@/src/domains/events/components/HomeHeroStates'
import { MobileActionProvider, useMobileHeroAction } from '@/src/core/components/layout/MobileAction'
import type { EventWithRelations } from '@/src/domains/events/service'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@/src/domains/events/attendance-actions', () => ({ saveMemory: vi.fn(async () => ({})) }))

const event = {
  id: 'e1',
  name: 'Show',
  date: '2026-06-15',
  venue_id: null,
  venues: null,
  lineups: null,
} as unknown as EventWithRelations

function ActionProbe() {
  const action = useMobileHeroAction()
  return <output data-testid="fixed-action">{action ? action.label : 'none'}</output>
}

describe('GuestHero mobile CTA (issue #117)', () => {
  it.each([
    ['with a catalog event', event],
    ['without a catalog event', undefined],
  ])('does not pin "Cortar tu talón" as a fixed mobile action %s', (_label, ev) => {
    render(
      <MobileActionProvider>
        <GuestHero event={ev} image={null} />
        <ActionProbe />
      </MobileActionProvider>,
    )
    expect(screen.getByTestId('fixed-action')).toHaveTextContent('none')
  })

  it.each([
    ['with a catalog event', event],
    ['without a catalog event', undefined],
  ])('renders inline "Crear cuenta" and "Probar la demo" links and no "Cortar tu talón" %s', (_label, ev) => {
    render(<GuestHero event={ev} image={null} />)
    expect(screen.queryByRole('link', { name: 'Cortar tu talón' })).toBeNull()
    expect(screen.getAllByRole('link', { name: 'Crear cuenta' }).length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByRole('link', { name: 'Probar la demo' }).length).toBeGreaterThanOrEqual(1)
  })
})

describe('GuestHero 3D ticket', () => {
  it('does not render hero-ticket-column or a sample ticket for guests', () => {
    render(<GuestHero event={event} image={null} />)
    expect(screen.queryByTestId('hero-ticket-column')).not.toBeInTheDocument()
    expect(screen.queryByTitle('Entrada de muestra — Show')).not.toBeInTheDocument()
  })

  it('shows no ticket when there is no catalog event', () => {
    render(<GuestHero event={undefined} image={null} />)
    expect(screen.queryByTestId('hero-ticket-column')).toBeNull()
  })
})
