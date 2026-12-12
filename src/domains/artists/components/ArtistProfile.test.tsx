// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ArtistProfile } from '@/src/domains/artists/components/ArtistProfile'
import type { ArtistWithEvents } from '@/src/domains/artists/service'
import type { FutureEvent } from '@/src/core/types'
import { setAttendanceStatus, removeAttendance } from '@/src/domains/events/attendance-actions'

vi.mock('@/src/domains/events/attendance-actions', () => ({
  setAttendanceStatus: vi.fn(), removeAttendance: vi.fn(), setTicket: vi.fn(),
}))

beforeEach(() => { vi.clearAllMocks() })

const wentEvent: ArtistWithEvents['events'][number] = {
  id: 'e1',
  name: 'Show pasado',
  date: '2020-01-01',
  venues: { name: 'Niceto', city: 'CABA' },
  event_photos: [],
  attendance: [{ status: 'went', rating: 5, review: 'Inolvidable' }],
}

const artist: ArtistWithEvents = {
  id: 'a1',
  name: 'Bandalos Chinos',
  genre: 'Indie',
  image_url: null,
  spotify_id: null,
  events: [wentEvent],
}

const baseProps = {
  artist,
  bio: 'Banda de indie pop argentina.',
  similarArtists: [{ name: 'Usted Señalemelo' }],
  upcomingEvents: [] as FutureEvent[],
  internalUpcoming: [] as ArtistWithEvents['events'],
  internalPast: [wentEvent],
  timesSeen: 1,
  averageRating: 5,
  bestNight: { event: wentEvent, rating: 5, review: 'Inolvidable' },
  stats: { listeners: '100K', spotifyFollowers: '50K' },
}

describe('ArtistProfile', () => {
  it('heading matches the rows listed when the list is capped', () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ ...wentEvent, id: 'e' + i, date: '2020-0' + (i + 1) + '-01' }))
    render(<ArtistProfile {...baseProps} internalPast={many} timesSeen={7} />)

    expect(screen.getByText('Las últimas 6 de 7 veces que fuiste')).toBeInTheDocument()
    expect(screen.queryByText('Las 7 veces que fuiste')).not.toBeInTheDocument()
  })

  it('keeps the plain heading when every show is listed', () => {
    render(<ArtistProfile {...baseProps} />)

    expect(screen.getByText('La única vez que fuiste')).toBeInTheDocument()
  })

  it('renders the bio, similar artists, and stats', () => {
    render(<ArtistProfile {...baseProps} />)

    expect(screen.getByText('Banda de indie pop argentina.')).toBeInTheDocument()
    expect(screen.getByText('Usted Señalemelo')).toBeInTheDocument()
    expect(screen.getByText('100K')).toBeInTheDocument()
    expect(screen.getByText('50K')).toBeInTheDocument()
  })

  it('omits the bio section when there is no bio', () => {
    render(<ArtistProfile {...baseProps} bio="" />)
    expect(screen.queryByText('Biografía')).not.toBeInTheDocument()
  })

  it('shows the shows-seen count and average rating in the stats row', () => {
    render(<ArtistProfile {...baseProps} />)
    expect(screen.getByText('Shows vistos')).toBeInTheDocument()
    expect(screen.getByText('Tu promedio')).toBeInTheDocument()
    expect(screen.getByText('5.0')).toBeInTheDocument()
  })

  it('renders the best-night review as a standalone quote', () => {
    render(<ArtistProfile {...baseProps} />)
    expect(screen.getByText('“Inolvidable”')).toBeInTheDocument()
  })

  it('omits the best-night quote when there is no review, even with a rating', () => {
    render(<ArtistProfile {...baseProps} bestNight={{ event: wentEvent, rating: 5, review: null }} />)
    expect(screen.queryByText(/Inolvidable/)).not.toBeInTheDocument()
  })

  it('lists internal upcoming shows as primary cards, linking to their event page', () => {
    const upcoming: ArtistWithEvents['events'][number] = {
      id: 'e2',
      name: null,
      date: '2099-01-01',
      venues: { name: 'Arena Central', city: 'CABA' },
      event_photos: [],
      attendance: [],
    }
    render(<ArtistProfile {...baseProps} internalUpcoming={[upcoming]} />)

    expect(screen.getByText('Arena Central')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Arena Central/ })).toHaveAttribute('href', '/events/e2')
  })

  it('marks and unmarks an upcoming show as interested', async () => {
    const upcoming = { ...wentEvent, id: 'e2', date: '2099-01-01', attendance: [] }
    vi.mocked(setAttendanceStatus).mockResolvedValue({})
    const { rerender } = render(<ArtistProfile {...baseProps} internalUpcoming={[upcoming]} canMarkAttendance upcomingStatuses={{ e2: null }} />)
    const button = screen.getByRole('button', { name: /Me interesa/ })
    await import('@testing-library/user-event').then(({ default: userEvent }) => userEvent.click(button))
    expect(setAttendanceStatus).toHaveBeenCalledWith('e2', 'interested')
    rerender(<ArtistProfile {...baseProps} internalUpcoming={[upcoming]} canMarkAttendance upcomingStatuses={{ e2: 'interested' }} />)
    expect(screen.getByRole('button', { name: /Me interesa/ })).toHaveAttribute('aria-pressed', 'true')
    vi.mocked(removeAttendance).mockResolvedValue({})
    await import('@testing-library/user-event').then(({ default: userEvent }) => userEvent.click(screen.getByRole('button', { name: /Me interesa/ })))
    expect(removeAttendance).toHaveBeenCalledWith('e2')
  })

  it('does not show attendance controls to visitors and reports action errors', async () => {
    const upcoming = { ...wentEvent, id: 'e2', date: '2099-01-01', attendance: [] }
    const guest = render(<ArtistProfile {...baseProps} internalUpcoming={[upcoming]} canMarkAttendance={false} />)
    expect(screen.queryByRole('button', { name: /Me interesa/ })).not.toBeInTheDocument()
    guest.rerender(<ArtistProfile {...baseProps} internalUpcoming={[upcoming]} canMarkAttendance upcomingStatuses={{ e2: null }} />)
    vi.mocked(setAttendanceStatus).mockResolvedValue({ error: 'No se pudo guardar' })
    await import('@testing-library/user-event').then(({ default: userEvent }) => userEvent.click(screen.getByRole('button', { name: /Me interesa/ })))
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo guardar')
  })

  it('shows external (Ticketmaster) upcoming shows with a Tickets link', () => {
    const externalEvent: FutureEvent = {
      id: 'ext-1',
      title: 'Show en Gira',
      datetime: '2099-01-01T20:00:00Z',
      venue: { name: 'Estadio', city: 'Mendoza', country: 'AR' },
      lineup: ['Bandalos Chinos'],
      url: 'https://tickets.example.com',
    }
    render(<ArtistProfile {...baseProps} upcomingEvents={[externalEvent]} />)

    expect(screen.getByText('Estadio')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Comprar entradas →' })).toHaveAttribute('href', 'https://tickets.example.com')
  })

  it('lists the venues seen at, deduplicated', () => {
    const secondNightSameVenue: ArtistWithEvents['events'][number] = {
      ...wentEvent,
      id: 'e3',
      date: '2021-01-01',
    }
    render(<ArtistProfile {...baseProps} internalPast={[wentEvent, secondNightSameVenue]} />)

    // 2 filas en "las veces que fuiste" (una por show) + 1 chip deduplicado en "dónde las viste"
    expect(screen.getAllByText('Niceto')).toHaveLength(3)
  })

  it('shows an empty-state prompt with a manual-add link when nothing was ever attended', () => {
    render(<ArtistProfile {...baseProps} internalPast={[]} timesSeen={0} averageRating={null} bestNight={null} />)

    expect(screen.getByText(/Todavía no tenés shows de Bandalos Chinos/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Cargar uno' })).toHaveAttribute('href', '/events/nuevo')
  })

  it('sends a guest with no shows of this artist to sign up, not to the add-show form', () => {
    render(<ArtistProfile {...baseProps} internalPast={[]} timesSeen={0} averageRating={null} bestNight={null} canAddShows={false} />)
    expect(screen.queryByRole('link', { name: 'Cargar uno' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Creá tu cuenta/ })).toHaveAttribute('href', '/signup')
  })

  it('keeps the add-show link for a signed-in user', () => {
    render(<ArtistProfile {...baseProps} internalPast={[]} timesSeen={0} averageRating={null} bestNight={null} />)
    expect(screen.getByRole('link', { name: 'Cargar uno' })).toHaveAttribute('href', '/events/nuevo')
  })
})
