import { describe, expect, it } from 'vitest'
import { guestTitleSize } from '@/src/domains/events/components/HomeHeroStates'

describe('guestTitleSize', () => {
  it('keeps the fixed mobile size for names with short words', () => {
    expect(guestTitleSize('Bandalos Chinos')).toContain('text-[66px]')
    expect(guestTitleSize('El Mató a un Policía Motorizado')).toContain('text-[66px]')
  })

  it('scales with the viewport on mobile and desktop when a single word is too long (>12 chars)', () => {
    const size = guestTitleSize('Los Fundamentalistas del Aire Acondicionado')
    expect(size).toContain('text-[clamp(36px,12.5vw,66px)]')
    expect(size).toContain('md:text-[clamp(44px,4vw,80px)]')
  })
})
