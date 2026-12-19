// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import StatsPage from '@/app/stats/page'
import { getStats } from '@/src/domains/stats/service'
import type { StatsData } from '@/src/domains/stats/service'

vi.mock('@/src/domains/stats/service', () => ({ getStats: vi.fn() }))

const year = new Date().getFullYear()

const STATS: StatsData = {
    totalShows: 50,
    showsAttended: 44,
    showsGoing: 3,
    showsInterested: 1,
    uniqueArtists: 17,
    uniqueVenues: 12,
    uniqueCities: ['CABA', 'La Plata', 'Córdoba', 'Santiago', 'Montevideo'],
    uniqueCountries: ['Argentina', 'Chile', 'Uruguay'],
    countries: [
        { name: 'Argentina', count: 40, cities: ['CABA', 'La Plata', 'Córdoba'] },
        { name: 'Chile', count: 3, cities: ['Santiago'] },
        { name: 'Uruguay', count: 1, cities: ['Montevideo'] },
    ],
    showsByYear: { [year - 3]: 9, [year - 2]: 13, [year]: 11 },
    upcomingByYear: { [year]: 2 },
    nextShow: { id: 'n1', name: 'Los Espíritus', date: `${year}-12-20`, venueName: 'Niceto Club', venueCity: 'CABA' },
    topArtists: [
        { name: 'Divididos', count: 7 },
        { name: 'Las Pelotas', count: 5 },
    ],
    topCities: [
        { name: 'CABA', count: 35 },
        { name: 'La Plata', count: 5 },
    ],
    artistDiscovery: { firstTime: 17, repeat: 27 },
    topVenues: [],
    averageRating: 4.2,
    totalRated: 31,
    rainyShows: 0,
    totalWithWeather: 0,
    earProtectionShows: 19,
    totalWithEarProtectionAnswer: 32,
    recentActivity: Array.from({ length: 7 }, (_, i) => ({
        id: `e${i}`,
        name: `Show ${i}`,
        date: `${year - 1}-0${i + 1}-10`,
        venueName: 'Niceto',
        venueCity: 'CABA',
        status: 'went',
        rating: 4,
    })),
}

async function renderPage(stats: StatsData = STATS) {
    vi.mocked(getStats).mockResolvedValue(stats)
    render(await StatsPage())
}

describe('Números', () => {
    beforeEach(() => vi.clearAllMocks())

    it('keeps the sections in the approved order', async () => {
        await renderPage()
        const headings = screen.getAllByRole('heading').map((h) => h.textContent)
        expect(headings.map((h) => h?.replace(/\s+/g, ' ').trim())).toEqual([
            'Números',
            'Shows por año',
            'Top 5 artistas',
            'Dónde',
            'Logros',
            'Últimos 5 shows',
        ])
    })

    it('headlines attended shows only, with the one-sentence summary', async () => {
        await renderPage()
        expect(screen.getByTestId('shows-attended')).toHaveTextContent('44')
        expect(screen.getByText('shows vividos')).toBeInTheDocument()
        const sentence = screen.getByText(/^En 4 años:/)
        expect(sentence.textContent).toBe('En 4 años: 17 artistas, 12 sedes, 5 ciudades y 3 países.')
        expect(within(sentence).getByText('17 artistas').tagName).toBe('B')
    })

    it('shows what is coming: tickets, interested and the next show', async () => {
        await renderPage()
        expect(screen.getByText('3 shows con entrada')).toBeInTheDocument()
        expect(screen.getByText('y 1 que te interesa')).toBeInTheDocument()
        expect(screen.getByRole('link', { name: 'Los Espíritus' })).toHaveAttribute('href', '/events/n1')
    })

    it('has the three equal cards with the real numbers', async () => {
        await renderPage()
        expect(screen.getByText('4,2')).toBeInTheDocument()
        expect(screen.getByText('puntaje promedio, de 31 shows calificados')).toBeInTheDocument()
        const repeated = screen.getByText(/tu banda más repetida/).parentElement!
        expect(repeated).toHaveTextContent('7')
        expect(within(repeated).getByText('Divididos')).toBeInTheDocument()
        expect(screen.getByText('19 de 32')).toBeInTheDocument()
        expect(screen.getByRole('img', { name: '59% de los shows con protección auditiva' })).toBeInTheDocument()
    })

    it('renders first-time vs repeat artist ratio and top cities breakdown', async () => {
        await renderPage()
        expect(screen.getByText('39% primera vez (17)')).toBeInTheDocument()
        expect(screen.getByText('61% repetidos (27)')).toBeInTheDocument()
        expect(screen.getByRole('img', { name: '39% primera vez, 61% repetidos' })).toBeInTheDocument()
        expect(screen.getByText('Top 5 ciudades')).toBeInTheDocument()
        expect(screen.getByText('35')).toBeInTheDocument()
    })

    it('labels the record year and shows upcoming shows as "attended + upcoming"', async () => {
        await renderPage()
        const labels = screen.getAllByText(/^\d{4}/).map((n) => n.textContent)
        expect(labels).toContain(`${year - 2}13récord`)
        expect(labels).toContain(`${year}11 + 2`)
    })

    it('lists countries with their counts and cities, and links to the full archive', async () => {
        await renderPage()
        expect(screen.getByText('Argentina').parentElement).toHaveTextContent('Argentina 40')
        expect(screen.getByText('CABA · La Plata · Córdoba')).toBeInTheDocument()
        expect(screen.getByRole('link', { name: 'Ver los 17 en el Archivo →' })).toHaveAttribute('href', '/coleccion')
    })

    it('shows locked achievements with their real progress', async () => {
        await renderPage()
        const cincuenta = screen
            .getAllByText('Cincuenta')
            .map((el) => el.closest('li'))
            .find(Boolean)!
        expect(cincuenta).toHaveTextContent('44 / 50')
        expect(screen.getByText('Divididos ×7')).toBeInTheDocument()
    })

    it('caps the latest shows at five and points the Wrapped button at a year with data', async () => {
        await renderPage()
        expect(screen.getAllByRole('link', { name: /^[A-Za-z]{3,4}\.? \d{4}/ })).toHaveLength(5)
        expect(screen.getByRole('link', { name: `Ver Wrapped ${year}` })).toHaveAttribute('href', `/wrapped?year=${year}`)
    })

    it('does not repeat the old per-venue, per-city or ranking sections', async () => {
        await renderPage()
        for (const gone of ['Sedes más visitadas', 'Ciudades', 'Artistas más vistos', 'Tu perfil musical']) {
            expect(screen.queryByText(gone)).not.toBeInTheDocument()
        }
    })

    it('without data, invites to add shows', async () => {
        await renderPage({ ...STATS, totalShows: 0, showsAttended: 0 })
        expect(screen.getByText('Todavía no hay datos')).toBeInTheDocument()
    })
})
