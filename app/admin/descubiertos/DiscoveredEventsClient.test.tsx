// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DiscoveredEventsClient, type DiscoveredEventRow } from './DiscoveredEventsClient'

const mockRefresh = vi.fn()
const reviewAction = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}))

function row(overrides: Partial<DiscoveredEventRow>): DiscoveredEventRow {
  return {
    id: 'disc-1',
    artist_name: 'Él Mató a un Policía Motorizado',
    venue_name: 'Estadio Obras',
    city: 'Buenos Aires',
    starts_at: '2026-12-20T21:00:00-03:00',
    event_day: '2026-12-20',
    ticket_url: 'https://tickets.example.com/el-mato',
    source: 'fuente-a.example',
    source_url: 'https://fuente-a.example/el-mato',
    status: 'pending',
    matched_event_id: null,
    first_seen_at: '2026-12-09T10:41:00-03:00',
    is_new_artist: true,
    spotify_id: null,
    venue_website: null,
    other_sources: [],
    catalogue_event_id: null,
    ...overrides,
  }
}

const EVENTS = [
  row({}),
  row({
    id: 'disc-2',
    artist_name: 'Babasónicos',
    venue_name: 'Sala Norte',
    city: 'Córdoba',
    is_new_artist: false,
    spotify_id: 'abc123',
    venue_website: 'https://venue-b.example/agenda',
    other_sources: ['fuente-c.example'],
  }),
  row({ id: 'disc-3', artist_name: 'Wos', status: 'matched', matched_event_id: 'evt-999', catalogue_event_id: 'evt-999' }),
]

const renderClient = () => render(<DiscoveredEventsClient initialEvents={EVENTS} reviewAction={reviewAction} />)
const title = () => screen.getByRole('heading', { level: 2 })
const queue = () => screen.getByRole('list', { name: /cola de revisión/i })
const checks = () => screen.getByRole('region', { name: /constatar/i })

describe('DiscoveredEventsClient', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    reviewAction.mockResolvedValue({ ok: true, eventId: 'evt-new' })
  })

  it('shows the first pending event and lists only pending ones', () => {
    renderClient()
    expect(title()).toHaveTextContent('Él Mató a un Policía Motorizado')
    expect(within(queue()).getAllByRole('button')).toHaveLength(2)
    expect(screen.queryByText('Wos')).not.toBeInTheDocument()
  })

  it('offers external checks in new tabs, only for data that exists', () => {
    renderClient()
    const google = within(checks()).getByRole('link', { name: /buscar en google/i })
    expect(decodeURIComponent(google.getAttribute('href')!)).toContain(
      'Él Mató a un Policía Motorizado Estadio Obras, Buenos Aires 20/12/2026'
    )
    expect(google).toHaveAttribute('target', '_blank')
    expect(within(checks()).getByRole('link', { name: /página original/i })).toHaveAttribute('href', 'https://fuente-a.example/el-mato')
    expect(within(checks()).getByRole('link', { name: /venta de entradas/i })).toBeInTheDocument()
    expect(within(checks()).queryByRole('link', { name: /spotify/i })).not.toBeInTheDocument()
    expect(within(checks()).queryByRole('link', { name: /agenda/i })).not.toBeInTheDocument()
    expect(within(checks()).queryByText(/confirmado por/i)).not.toBeInTheDocument()
  })

  it('shows Spotify, venue agenda and agreement between sources', () => {
    renderClient()
    fireEvent.click(within(queue()).getByRole('button', { name: /babasónicos/i }))
    expect(within(checks()).getByRole('link', { name: /spotify/i })).toHaveAttribute('href', 'https://open.spotify.com/artist/abc123')
    expect(within(checks()).getByRole('link', { name: /agenda de la sede/i })).toHaveAttribute('href', 'https://venue-b.example/agenda')
    expect(within(checks()).getByText(/confirmado por 2 fuentes/i)).toBeInTheDocument()
    expect(within(checks()).getByRole('link', { name: /fuente-a\.example/i })).toHaveAttribute('href', 'https://fuente-a.example/el-mato')
  })

  it('shows raw_title under Título original and falls back to artist_name when null', () => {
    const withRaw = row({ id: '1', artist_name: 'El Mató', raw_title: 'El Mató en Obras - Noche 1' })
    const withoutRaw = row({ id: '2', artist_name: 'Divididos', raw_title: null })
    render(<DiscoveredEventsClient initialEvents={[withRaw, withoutRaw]} reviewAction={vi.fn()} />)
    expect(screen.getAllByText(/El Mató en Obras - Noche 1/).length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: /siguiente/i }))
    expect(screen.getAllByText(/«Divididos»/).length).toBeGreaterThan(0)
  })

  it('filters by chip and search', () => {
    renderClient()
    fireEvent.click(screen.getByRole('button', { name: /córdoba · 1/i }))
    expect(title()).toHaveTextContent('Babasónicos')
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'nadie' } })
    expect(screen.getByText(/no hay fechas/i)).toBeInTheDocument()
  })

  it('reaches already-matched events through the filters panel', () => {
    renderClient()
    fireEvent.click(screen.getByRole('button', { name: /^filtros$/i }))
    fireEvent.change(screen.getByLabelText(/estado/i), { target: { value: 'matched' } })
    expect(title()).toHaveTextContent('Wos')
    expect(screen.getByRole('link', { name: /ver evento/i })).toHaveAttribute('href', '/events/evt-999')
    expect(screen.queryByRole('button', { name: /^aprobar/i })).not.toBeInTheDocument()
  })

  it('approves without edits, then moves focus to the next item', async () => {
    renderClient()
    fireEvent.click(screen.getByRole('button', { name: /^aprobar/i }))
    await waitFor(() => expect(title()).toHaveTextContent('Babasónicos'))
    expect(reviewAction).toHaveBeenCalledWith('disc-1', true, undefined)
    expect(title()).toHaveFocus()
    expect(mockRefresh).toHaveBeenCalled()
  })

  it('sends only the edited fields when approving', async () => {
    renderClient()
    fireEvent.change(screen.getByRole('textbox', { name: /sede/i }), { target: { value: 'Obras Sanitarias, CABA' } })
    fireEvent.change(screen.getByLabelText(/^fecha$/i, { selector: 'input' }), { target: { value: '2026-12-21T22:00' } })
    fireEvent.click(screen.getByRole('button', { name: /^aprobar/i }))
    await waitFor(() =>
      expect(reviewAction).toHaveBeenCalledWith('disc-1', true, {
        venueName: 'Obras Sanitarias',
        city: 'CABA',
        startsAt: '2026-12-21T22:00:00-03:00',
      })
    )
  })

  it('supports A, R and J, ignoring keys typed into fields', async () => {
    renderClient()
    fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'a' })
    expect(reviewAction).not.toHaveBeenCalled()

    fireEvent.keyDown(window, { key: 'j' })
    expect(title()).toHaveTextContent('Babasónicos')
    expect(title()).toHaveFocus()

    fireEvent.keyDown(window, { key: 'r' })
    await waitFor(() => expect(reviewAction).toHaveBeenCalledWith('disc-2', false, undefined))
    await waitFor(() => expect(title()).toHaveTextContent('Él Mató'))
  })

  it('keeps the item and explains when editing is not enabled in the database', async () => {
    reviewAction.mockResolvedValue({ ok: false, editUnavailable: true, error: 'x' })
    renderClient()
    fireEvent.click(screen.getByRole('button', { name: /^aprobar/i }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/todavía no está habilitado/i))
    expect(title()).toHaveTextContent('Él Mató')
  })
})
