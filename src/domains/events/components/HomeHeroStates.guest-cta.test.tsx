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
  ])('renders an inline mobile "Cortar tu talón" link to login %s', (_label, ev) => {
    render(<GuestHero event={ev} image={null} />)
    const mobileLinks = screen
      .getAllByRole('link', { name: 'Cortar tu talón' })
      .filter((a) => a.className.includes('md:hidden'))
    expect(mobileLinks).toHaveLength(1)
    expect(mobileLinks[0]).toHaveAttribute('href', '/login')
    expect(mobileLinks[0].className).not.toMatch(/\bfixed\b/)
  })
})
