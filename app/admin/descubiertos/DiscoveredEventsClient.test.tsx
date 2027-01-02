// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DiscoveredEventsClient, type DiscoveredEventRow } from './DiscoveredEventsClient'

const mockRefresh = vi.fn()
const reviewAction = vi.fn()
const bulkAction = vi.fn()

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
    matched_artist: null,
    matched_venue: null,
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

const renderClient = () => render(<DiscoveredEventsClient initialEvents={EVENTS} reviewAction={reviewAction} bulkAction={bulkAction} />)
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
    render(<DiscoveredEventsClient initialEvents={[withRaw, withoutRaw]} reviewAction={vi.fn()} bulkAction={vi.fn()} />)
    expect(screen.getAllByText(/El Mató en Obras - Noche 1/).length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: /siguiente/i }))
    expect(screen.getAllByText(/«Divididos»/).length).toBeGreaterThan(0)
  })

  it('filters by chip and search', () => {
    renderClient()
    fireEvent.click(screen.getByRole('button', { name: /córdoba\s*· 1/i }))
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
    expect(screen.queryByRole('button', { name: 'Aprobar' })).not.toBeInTheDocument()
  })

  it('approves without edits, then moves focus to the next item', async () => {
    renderClient()
    fireEvent.click(screen.getByRole('button', { name: 'Aprobar' }))
    await waitFor(() => expect(title()).toHaveTextContent('Babasónicos'))
    expect(reviewAction).toHaveBeenCalledWith('disc-1', true, undefined)
    // The effect that moves focus runs after the new title is painted.
    await waitFor(() => expect(title()).toHaveFocus())
    expect(mockRefresh).toHaveBeenCalled()
  })

  it('sends only the edited fields when approving', async () => {
    renderClient()
    fireEvent.change(screen.getByRole('textbox', { name: /sede/i }), { target: { value: 'Obras Sanitarias, CABA' } })
    fireEvent.change(screen.getByLabelText(/^fecha$/i, { selector: 'input' }), { target: { value: '2026-12-21T22:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Aprobar' }))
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
    fireEvent.click(screen.getByRole('button', { name: 'Aprobar' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/todavía no está habilitado/i))
    expect(title()).toHaveTextContent('Él Mató')
  })
})

describe('moderation at volume', () => {
  const confirmed = (overrides: Partial<DiscoveredEventRow>) =>
    row({ is_new_artist: false, other_sources: ['fuente-b.example'], ...overrides })
  const QUEUE = [
    row({ id: 'late-new', artist_name: 'Nueva', event_day: '2026-12-28', starts_at: '2026-12-28T21:00:00-03:00', other_sources: ['b', 'c'] }),
    confirmed({ id: 'mid', artist_name: 'Divididos', event_day: '2026-12-22', starts_at: '2026-12-22T21:00:00-03:00' }),
    // Same artist and day as `mid`: one show, counted once.
    confirmed({ id: 'mid-bis', artist_name: 'DIVIDIDOS', event_day: '2026-12-22', starts_at: '2026-12-22T22:00:00-03:00' }),
    row({ id: 'soon', artist_name: 'Louta', is_new_artist: false, event_day: '2026-12-15', starts_at: '2026-12-15T21:00:00-03:00' }),
    confirmed({ id: 'in-catalogue', artist_name: 'Wos', catalogue_event_id: 'evt-1', event_day: '2026-12-23', starts_at: '2026-12-23T21:00:00-03:00' }),
  ]
  const renderQueue = () =>
    render(<DiscoveredEventsClient initialEvents={QUEUE} reviewAction={reviewAction} bulkAction={bulkAction} />)
  const names = () => within(queue()).getAllByRole('button').map((b) => b.querySelector('strong')!.textContent)
  const bulkButton = () =>
    screen.getByRole('button', { name: 'Aprobar todos los confirmados por 2+ fuentes con artista existente' })

  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-09T12:00:00-03:00'))
    bulkAction.mockResolvedValue({ ok: true, approved: ['mid'] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('filters artists already in Ritual from new ones', () => {
    renderQueue()
    fireEvent.click(screen.getByRole('button', { name: 'Artista ya en Ritual' }))
    expect(names()).toEqual(['Louta', 'Divididos', 'DIVIDIDOS', 'Wos'])
    fireEvent.click(screen.getByRole('button', { name: 'Artista nuevo' }))
    expect(names()).toEqual(['Nueva'])
  })

  it('sorts soonest first by default, or by number of confirming sources', () => {
    renderQueue()
    expect(names()).toEqual(['Louta', 'Divididos', 'DIVIDIDOS', 'Wos', 'Nueva'])
    fireEvent.change(screen.getByRole('combobox', { name: 'Ordenar' }), { target: { value: 'sources' } })
    expect(names()).toEqual(['Nueva', 'Divididos', 'DIVIDIDOS', 'Wos', 'Louta'])
  })

  it('confirms with the number of shows before bulk approving, then removes the approved ones', async () => {
    renderQueue()
    fireEvent.click(bulkButton())
    const dialog = screen.getByRole('dialog', { name: /aprobar confirmados/i })
    expect(dialog).toHaveTextContent('Se van a aprobar 1 fechas')
    expect(bulkAction).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Aprobar 1' }))
    await waitFor(() => expect(bulkAction).toHaveBeenCalledWith(['mid', 'mid-bis']))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Fechas aprobadas: 1.'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(names()).toEqual(['Louta', 'DIVIDIDOS', 'Wos', 'Nueva'])
    expect(mockRefresh).toHaveBeenCalled()
  })

  it('cancels without approving and ignores review shortcuts while the dialog is open', () => {
    renderQueue()
    fireEvent.click(bulkButton())
    fireEvent.keyDown(window, { key: 'a' })
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(reviewAction).not.toHaveBeenCalled()
    expect(bulkAction).not.toHaveBeenCalled()
  })

  it('reports a failed bulk approval and keeps the queue', async () => {
    bulkAction.mockResolvedValue({ ok: false, approved: [], error: 'boom' })
    renderQueue()
    fireEvent.click(bulkButton())
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Aprobar 1' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Error: boom'))
    expect(names()).toHaveLength(5)
  })

  it('disables bulk approval when nothing qualifies', () => {
    render(<DiscoveredEventsClient initialEvents={[row({})]} reviewAction={reviewAction} bulkAction={bulkAction} />)
    expect(bulkButton()).toBeDisabled()
  })
})
