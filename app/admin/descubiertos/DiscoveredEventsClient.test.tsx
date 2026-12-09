// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DiscoveredEventsClient, type DiscoveredEventRow } from './DiscoveredEventsClient'

const mockRefresh = vi.fn()
const mockReviewAction = vi.fn()
const mockBulkReviewAction = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}))

vi.mock('./actions', () => ({
  reviewDiscoveredEventAction: (...args: unknown[]) => mockReviewAction(...args),
  bulkReviewDiscoveredEventsAction: (...args: unknown[]) => mockBulkReviewAction(...args),
}))

const FIXTURE_EVENTS: DiscoveredEventRow[] = [
  {
    id: 'disc-1',
    artist_name: 'Él Mató a un Policía Motorizado',
    venue_name: 'Estadio Obras',
    city: 'Buenos Aires',
    starts_at: '2026-12-20T21:00:00-03:00',
    event_day: '2026-12-20',
    ticket_url: 'https://tickets.example.com/el-mato',
    source: 'passline',
    source_url: 'https://passline.com/el-mato',
    status: 'pending',
    matched_event_id: null,
  },
  {
    id: 'disc-2',
    artist_name: 'Babasónicos',
    venue_name: 'Quality Espacio',
    city: 'Córdoba',
    starts_at: '2026-12-28T21:00:00-03:00',
    event_day: '2026-12-28',
    ticket_url: null,
    source: 'allaccess',
    source_url: 'https://allaccess.com/babasonicos',
    status: 'pending',
    matched_event_id: null,
  },
  {
    id: 'disc-3',
    artist_name: 'Wos',
    venue_name: 'Movistar Arena',
    city: 'Buenos Aires',
    starts_at: '2026-12-30T21:00:00-03:00',
    event_day: '2026-12-30',
    ticket_url: null,
    source: 'passline',
    source_url: 'https://passline.com/wos',
    status: 'matched',
    matched_event_id: 'evt-999',
  },
]

describe('DiscoveredEventsClient', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockReviewAction.mockResolvedValue({ ok: true, eventId: 'evt-new' })
    mockBulkReviewAction.mockResolvedValue({ processed: 2, failed: [] })
  })

  it('renders pending events with source and ticket links', () => {
    render(<DiscoveredEventsClient initialEvents={FIXTURE_EVENTS} />)

    expect(screen.getByText('Él Mató a un Policía Motorizado')).toBeInTheDocument()
    expect(screen.getByText('Babasónicos')).toBeInTheDocument()
    expect(screen.queryByText('Wos')).not.toBeInTheDocument()

    const sourceLinks = screen.getAllByRole('link', { name: /fuente/i })
    expect(sourceLinks[0]).toHaveAttribute('href', 'https://passline.com/el-mato')
    expect(screen.getByRole('link', { name: /entradas/i })).toHaveAttribute(
      'href',
      'https://tickets.example.com/el-mato'
    )
  })

  it('filters by search, source, city, date range, and status', () => {
    render(<DiscoveredEventsClient initialEvents={FIXTURE_EVENTS} />)

    fireEvent.change(screen.getByRole('searchbox', { name: /buscar eventos descubiertos/i }), {
      target: { value: 'babasónicos' },
    })
    expect(screen.queryByText('Él Mató a un Policía Motorizado')).not.toBeInTheDocument()
    expect(screen.getByText('Babasónicos')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /limpiar filtros/i }))
    expect(screen.getByText('Él Mató a un Policía Motorizado')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/estado/i), { target: { value: 'matched' } })
    expect(screen.getByText('Wos')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /ver evento en catálogo/i })).toHaveAttribute(
      'href',
      '/events/evt-999'
    )
  })

  it('approves a single pending event', async () => {
    render(<DiscoveredEventsClient initialEvents={FIXTURE_EVENTS} />)

    const approveButtons = screen.getAllByRole('button', { name: /^aprobar$/i })
    fireEvent.click(approveButtons[0])

    await waitFor(() => {
      expect(mockReviewAction).toHaveBeenCalledWith('disc-1', true)
    })
    expect(mockRefresh).toHaveBeenCalled()
  })

  it('supports bulk select with confirmation dialog', async () => {
    render(<DiscoveredEventsClient initialEvents={FIXTURE_EVENTS} />)

    fireEvent.click(screen.getByLabelText(/seleccionar todos los pendientes visibles/i))
    fireEvent.click(screen.getByRole('button', { name: /aprobar seleccionados/i }))

    const dialog = screen.getByRole('dialog')
    expect(dialog).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^confirmar$/i }))

    await waitFor(() => {
      expect(mockBulkReviewAction).toHaveBeenCalledWith(['disc-1', 'disc-2'], true)
    })
  })
})
