// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { WrappedStories } from './WrappedStories'

const player = { playing: false, start: vi.fn(async () => { player.playing = true }), stop: vi.fn(() => { player.playing = false }), dispose: vi.fn() }
vi.mock('@/src/domains/stats/wrapped-audio', () => ({
  createAmbientPlayer: vi.fn(() => player),
  browserAudioContext: vi.fn(),
}))

// jsdom has no PointerEvent: a MouseEvent carries the same clientX/clientY.
if (!('PointerEvent' in window)) Object.defineProperty(window, 'PointerEvent', { value: MouseEvent })

function mockReducedMotion(reduce: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: reduce && query.includes('reduce'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as never
}

vi.mock('html-to-image', () => ({
  toPng: vi.fn().mockResolvedValue('data:image/png;base64,mock')
}))

describe('WrappedStories', () => {
  const slides = [
    { kind: 'cover' as const, content: <div>Slide 1</div> },
    { kind: 'shows' as const, content: <div>Slide 2</div> }
  ]

  it('renders story content and navigation buttons including Descargar', () => {
    render(<WrappedStories slides={slides} handle="testuser" />)
    
    expect(screen.getByText('Slide 1')).toBeInTheDocument()
    expect(screen.getByText('@testuser')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Descargar' })).toBeInTheDocument()
  })

  it('triggers download when Descargar button is clicked', async () => {
    render(<WrappedStories slides={slides} handle="testuser" />)

    const downloadButton = screen.getByRole('button', { name: 'Descargar' })
    await userEvent.click(downloadButton)

    const { toPng } = await import('html-to-image')
    expect(toPng).toHaveBeenCalled()
  })

  it('shows a visible error message when the export fails, instead of failing silently', async () => {
    const { toPng } = await import('html-to-image')
    vi.mocked(toPng).mockRejectedValueOnce(new Error('tainted canvas'))

    render(<WrappedStories slides={slides} handle="testuser" />)

    const downloadButton = screen.getByRole('button', { name: 'Descargar' })
    await userEvent.click(downloadButton)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo descargar la imagen. Probá de nuevo.'
    )
  })
})

describe('WrappedStories for a guest (no handle)', () => {
  const guestSlides = [{ kind: 'cover', content: <p>Uno</p> }] as never

  it('shows "Demo" instead of a fake @handle and no dead-end profile link', () => {
    render(<WrappedStories slides={guestSlides} handle={null} />)

    expect(screen.queryByText('@vos')).not.toBeInTheDocument()
    expect(screen.getByText('Demo')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Ver perfil' })).not.toBeInTheDocument()
  })

  it('keeps the handle and the profile link for a signed-in user', () => {
    render(<WrappedStories slides={guestSlides} handle="testuser" />)

    expect(screen.getByText('@testuser')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver perfil' })).toBeInTheDocument()
  })
})

describe('WrappedStories navigation, motion and music', () => {
  const deck = [
    { kind: 'cover' as const, content: <div>Uno</div> },
    { kind: 'shows' as const, content: <div>Dos</div> },
    { kind: 'closing' as const, content: <div>Tres</div> },
  ]

  afterEach(() => {
    mockReducedMotion(false)
    player.playing = false
    vi.clearAllMocks()
  })

  it('moves with the arrow keys and the side taps, clamped to the deck', async () => {
    mockReducedMotion(false)
    render(<WrappedStories slides={deck} handle="u" />)
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByText('Dos')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Placa siguiente' }))
    expect(screen.getByText('Tres')).toBeInTheDocument()
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByText('Tres')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Placa anterior' }))
    expect(screen.getByText('Dos')).toBeInTheDocument()
  })

  it('swipes: left goes forward, right goes back', () => {
    mockReducedMotion(false)
    render(<WrappedStories slides={deck} handle="u" />)
    const card = screen.getByRole('group')
    fireEvent.pointerDown(card, { clientX: 300, clientY: 200 })
    fireEvent.pointerUp(card, { clientX: 200, clientY: 205 })
    expect(screen.getByText('Dos')).toBeInTheDocument()
    fireEvent.pointerDown(card, { clientX: 100, clientY: 200 })
    fireEvent.pointerUp(card, { clientX: 220, clientY: 200 })
    expect(screen.getByText('Uno')).toBeInTheDocument()
  })

  it('auto-advances when the progress segment finishes, and not while paused', async () => {
    mockReducedMotion(false)
    render(<WrappedStories slides={deck} handle="u" />)
    fireEvent.animationEnd(screen.getByTestId('wrapped-progress'))
    expect(screen.getByText('Dos')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Pausar' }))
    expect(screen.queryByTestId('wrapped-progress')).toHaveStyle({ '--wrp-state': 'paused' })
    expect(screen.getByRole('button', { name: 'Reanudar' })).toBeInTheDocument()
  })

  it('with reduced motion nothing advances by itself and there is no pause control', () => {
    mockReducedMotion(true)
    render(<WrappedStories slides={deck} handle="u" />)
    expect(screen.queryByTestId('wrapped-progress')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Pausar' })).not.toBeInTheDocument()
  })

  it('keeps music off until the user taps, then toggles it', async () => {
    mockReducedMotion(false)
    render(<WrappedStories slides={deck} handle="u" />)
    expect(player.start).not.toHaveBeenCalled()
    const on = screen.getByRole('button', { name: 'Activar música' })
    expect(on).toHaveAttribute('aria-pressed', 'false')
    await act(async () => { await userEvent.click(on) })
    expect(player.start).toHaveBeenCalledTimes(1)
    const off = screen.getByRole('button', { name: 'Silenciar música' })
    expect(off).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(off)
    expect(player.stop).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Activar música' })).toBeInTheDocument()
  })

  it('gives every control a 44px touch target', () => {
    mockReducedMotion(false)
    render(<WrappedStories slides={deck} handle="u" />)
    for (const name of ['Anterior', 'Siguiente', 'Descargar', 'Pausar', 'Activar música']) {
      expect(screen.getByRole('button', { name })).toHaveClass('min-h-11')
    }
  })
})
