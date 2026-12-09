// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ShareShowButton } from './ShareShowButton'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('ShareShowButton', () => {
  it('uses the Web Share API when available', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { ...navigator, share })
    render(<ShareShowButton message="Voy a ver X" url="https://ritual.test/events/1" title="X" />)
    fireEvent.click(screen.getByRole('button', { name: /compartir/i }))
    expect(share).toHaveBeenCalledWith({ title: 'X', text: 'Voy a ver X', url: 'https://ritual.test/events/1' })
  })

  it('falls back to opening WhatsApp when Web Share is unavailable', () => {
    vi.stubGlobal('navigator', { ...navigator, share: undefined })
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    render(<ShareShowButton message="Voy a ver X" url="https://ritual.test/events/1" title="X" />)
    fireEvent.click(screen.getByRole('button', { name: /compartir/i }))
    expect(open).toHaveBeenCalledTimes(1)
    const [href, target, features] = open.mock.calls[0]
    expect(String(href)).toContain('https://wa.me/?text=')
    expect(target).toBe('_blank')
    expect(features).toContain('noopener')
  })
})
