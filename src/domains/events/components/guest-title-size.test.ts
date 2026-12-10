import { describe, expect, it } from 'vitest'
import { guestTitleSize } from '@/src/domains/events/components/HomeHeroStates'

describe('guestTitleSize', () => {
  it('keeps the fixed mobile size for names with short words', () => {
    expect(guestTitleSize('Bandalos Chinos')).toBe('text-[66px]')
    expect(guestTitleSize('El Mató a un Policía Motorizado')).toBe('text-[66px]')
  })

  it('scales with the viewport when a single word is too long to fit', () => {
    expect(guestTitleSize('Los Fundamentalistas del Aire Acondicionado')).toBe('text-[clamp(36px,12.5vw,66px)]')
  })
})
