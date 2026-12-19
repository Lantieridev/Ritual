import { describe, it, expect } from 'vitest'
import { parseTicketOcrText } from './ticket-ocr'

describe('parseTicketOcrText', () => {
  it('extracts ISO date, time, and non-empty lines', () => {
    const result = parseTicketOcrText('Bandalos Chinos\nNiceto Club\n2026-10-10 21:30 hs')
    expect(result).toEqual({
      date: '2026-10-10',
      time: '21:30',
      lines: ['Bandalos Chinos', 'Niceto Club', '2026-10-10 21:30 hs'],
    })
  })

  it('extracts DD/MM/YYYY date and normalizes single-digit hour', () => {
    const result = parseTicketOcrText('Divididos\n5/11/2026\n9:00')
    expect(result).toEqual({
      date: '2026-11-05',
      time: '09:00',
      lines: ['Divididos', '5/11/2026', '9:00'],
    })
  })
})
