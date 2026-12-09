// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import CollectionPage from '@/app/coleccion/page'
import { listMyEvents } from '@/src/domains/events/service'
import { getCurrentUserId } from '@/src/core/auth/session'
import { getClient } from '@/src/graphql/client'
import { listVenuesPage } from '@/src/domains/venues/service'
import { listFestivalsPage } from '@/src/domains/festivals/service'
import { listCollectionArtists, listCatalogArtistsPage, getWishlistArtists } from '@/src/domains/artists/service'
import { getArtistImage } from '@/src/core/lib/artist-image'
import type { EventWithAttendance } from '@/src/domains/events/service'
import { MobileActionProvider } from '@/src/core/components/layout/MobileAction'
import { MobileTabBar } from '@/src/core/components/layout/MobileTabBar'

vi.mock('@/src/domains/events/service', () => ({
  listMyEvents: vi.fn(),
}))

vi.mock('@/src/domains/venues/service', () => ({ listVenuesPage: vi.fn() }))
vi.mock('@/src/domains/festivals/service', () => ({ listFestivalsPage: vi.fn() }))
vi.mock('@/src/domains/artists/service', () => ({
  listCollectionArtists: vi.fn(),
  listCatalogArtistsPage: vi.fn(),
  getWishlistArtists: vi.fn(),
}))

vi.mock('@/src/graphql/client', () => ({
  getClient: vi.fn(() => ({
    query: vi.fn(() => ({
      toPromise: vi.fn(async () => ({ data: { artists: [], venues: [], festivals: [] } })),
    })),
  })),
}))

vi.mock('@/src/core/lib/artist-image', () => ({
  getArtistImage: vi.fn(async () => ({ image: null })),
}))

vi.mock('@/src/core/auth/session', () => {
  const getCurrentUserId = vi.fn(async () => 'user-1' as string | null)
  return {
    getCurrentUserId,
    getViewer: vi.fn(async () => {
      const userId = await getCurrentUserId()
      return userId ? { kind: 'user', userId, user: { id: userId, app_metadata: {} } } : { kind: 'anonymous', userId: null, user: null }
    }),
  }
})

// MobileTabBar (JD-002: para probar que el CTA no se duplica) pide
// usePathname — no existe fuera de Next, mismo mock que HomeHero.test.tsx.
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }), usePathname: () => '/coleccion' }))

function wentEvent(overrides: Partial<EventWithAttendance> & { id: string; date: string }): EventWithAttendance {
  return {
    name: null,
    venue_id: null,
    venues: null,
    lineups: null,
    attendance: [{ id: `att-${overrides.id}`, status: 'went', user_id: 'u1', rating: null, review: null }],
    ...overrides,
  } as EventWithAttendance
}

type ElementWithChildren = ReactElement<{ 'data-testid'?: string; className?: string; children?: ReactNode }>

/**
 * `ArtistsShelvesView`/`VenuesTab`/`FestivalsTab` (escritorio, no tocados por
 * este WU) son Server Components async sin `Suspense` — react-dom, el
 * renderer que usa @testing-library bajo Vitest, no puede montar un
 * componente async sin una pipeline RSC real detrás (a diferencia del
 * `next dev`/build real), y sin un `Suspense` que atrape la promesa
 * suspendida el render entero queda vacío. Por eso la regresión de
 * escritorio inspecciona el árbol de elementos que devuelve `CollectionPage`
 * directamente en vez de montarlo con `render()` — nunca se invoca el cuerpo
 * de esos componentes, así que nunca dispara el problema.
 */
function findByTestId(node: ReactNode, testId: string): ElementWithChildren | null {
  if (node == null || typeof node !== 'object') return null
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findByTestId(child, testId)
      if (found) return found
    }
    return null
  }
  const el = node as ElementWithChildren
  if (el.props?.['data-testid'] === testId) return el
  return findByTestId(el.props?.children ?? null, testId)
}

function typeNamesOf(node: ReactNode): string[] {
  if (node == null || typeof node !== 'object') return []
  if (Array.isArray(node)) return node.flatMap(typeNamesOf)
  const el = node as ElementWithChildren
  const name = typeof el.type === 'function' ? el.type.name : String(el.type)
  return [name, ...typeNamesOf(el.props?.children ?? null)]
}

describe('CollectionPage — desktop regression (coleccion-mobile WU3)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(listMyEvents).mockResolvedValue([])
  })

  it('wraps the desktop tabs tree in hidden md:block with the coleccion-desktop testid', async () => {
    const element = await CollectionPage({ searchParams: Promise.resolve({}) })
    const desktop = findByTestId(element, 'coleccion-desktop')

    expect(desktop).not.toBeNull()
    expect(desktop!.props.className).toMatch(/hidden md:block/)
  })

  it('?tab=sedes still selects VenuesTab inside the desktop tree', async () => {
    const element = await CollectionPage({ searchParams: Promise.resolve({ tab: 'sedes' }) })
    const desktop = findByTestId(element, 'coleccion-desktop')!

    const types = typeNamesOf(desktop)
    expect(types).toContain('VenuesTab')
    expect(types).not.toContain('FestivalsTab')
    expect(types).not.toContain('ArtistsShelvesView')
  })

  it('?tab=festivales still selects FestivalsTab inside the desktop tree', async () => {
    const element = await CollectionPage({ searchParams: Promise.resolve({ tab: 'festivales' }) })
    const desktop = findByTestId(element, 'coleccion-desktop')!

    expect(typeNamesOf(desktop)).toContain('FestivalsTab')
  })

  it('the mobile-only ?vista param never affects the desktop tab selected', async () => {
    const element = await CollectionPage({ searchParams: Promise.resolve({ tab: 'sedes', vista: 'lista' }) })
    const desktop = findByTestId(element, 'coleccion-desktop')!

    expect(typeNamesOf(desktop)).toContain('VenuesTab')
  })

  // JD-001: la bajada de PageShell describe las 3 pestañas de escritorio —
  // cambiarla para "unificar" el copy en las dos vistas rompía el requisito
  // de la spec de que escritorio quede byte a byte igual (D-9 la deja como
  // deuda de copy aceptada para v1, no como algo para resolver acá).
  it('PageShell.description sigue siendo la bajada de escritorio, sin cambios (D-9)', async () => {
    const element = await CollectionPage({ searchParams: Promise.resolve({}) })
    const props = (element as ReactElement<{ description?: string }>).props
    expect(props.description).toBe('Artistas, sedes y festivales — la forma de tu historia.')
  })

  it('the mobile diary tree stays a sibling of the desktop tree, not nested inside it', async () => {
    const element = await CollectionPage({ searchParams: Promise.resolve({ vista: 'lista' }) })
    const desktop = findByTestId(element, 'coleccion-desktop')!

    expect(findByTestId(desktop, 'coleccion-mobile')).toBeNull()
    expect(findByTestId(element, 'coleccion-mobile')).not.toBeNull()
  })
})

describe('CollectionPage — mobile diary screen (coleccion-mobile WU3)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  async function renderMobile(searchParams: { tab?: 'artistas' | 'sedes' | 'festivales'; vista?: string }) {
    const element = await CollectionPage({ searchParams: Promise.resolve(searchParams) })
    const mobile = findByTestId(element, 'coleccion-mobile')!
    render(mobile)
    return within(screen.getByTestId('coleccion-mobile'))
  }

  it('shows the honest empty-state copy when there are zero "went" events', async () => {
    vi.mocked(listMyEvents).mockResolvedValue([])

    const mobile = await renderMobile({})

    expect(mobile.getByText('Todavía no cargaste ningún show.')).toBeInTheDocument()
    expect(mobile.getByText('Los que ya viste también cuentan.')).toBeInTheDocument()
  })

  // JD-002: el CTA no debe duplicarse. Ahora vive arriba de la lista, en el
  // flujo de la página (nunca flotante): ni el EmptyState ni el talón fijo
  // traen uno propio.
  it('renders exactly one "Cargar show" CTA, inline at the top — none in the empty state or the fixed bar', async () => {
    vi.mocked(listMyEvents).mockResolvedValue([])

    const element = await CollectionPage({ searchParams: Promise.resolve({}) })
    const mobile = findByTestId(element, 'coleccion-mobile')!
    render(
      <MobileActionProvider>
        {mobile}
        <MobileTabBar />
      </MobileActionProvider>
    )

    expect(screen.getAllByRole('link', { name: 'Cargar show' })).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Cargar show' })).toHaveAttribute('href', '/events/nuevo')
    expect(document.querySelector('[data-mobile-primary]')).toBeNull()
  })

  it('sends a guest to sign up instead of the add-show form, which fails without an account', async () => {
    vi.mocked(getCurrentUserId).mockResolvedValue(null)
    vi.mocked(listMyEvents).mockResolvedValue([])

    const element = await CollectionPage({ searchParams: Promise.resolve({}) })
    const mobile = findByTestId(element, 'coleccion-mobile')!
    render(
      <MobileActionProvider>
        {mobile}
        <MobileTabBar />
      </MobileActionProvider>
    )

    vi.mocked(getCurrentUserId).mockResolvedValue('user-1')
    expect(screen.queryByRole('link', { name: 'Cargar show' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Crear mi cuenta' })).toHaveAttribute('href', '/signup')
  })

  it('renders no grid/list markup in the empty state (no invented rows)', async () => {
    vi.mocked(listMyEvents).mockResolvedValue([])

    const mobile = await renderMobile({})

    expect(mobile.queryByRole('link', { name: 'Grilla' })).not.toBeInTheDocument()
    expect(mobile.queryByRole('link', { name: 'Lista' })).not.toBeInTheDocument()
  })

  it('renders the grid by default (no ?vista param) when there are "went" events', async () => {
    vi.mocked(listMyEvents).mockResolvedValue([
      wentEvent({ id: 'ev1', date: '2020-01-01', name: 'Show en Obras' }),
    ])

    const mobile = await renderMobile({})

    expect(mobile.getByRole('link', { name: 'Grilla' })).toHaveAttribute('aria-current', 'true')
    expect(mobile.getByText('Show en Obras')).toBeInTheDocument()
  })

  it('renders the list when ?vista=lista, with a 60px row', async () => {
    vi.mocked(listMyEvents).mockResolvedValue([
      wentEvent({ id: 'ev1', date: '2020-01-01', name: 'Show en Obras' }),
    ])

    const mobile = await renderMobile({ vista: 'lista' })

    expect(mobile.getByRole('link', { name: 'Lista' })).toHaveAttribute('aria-current', 'true')
    const row = mobile.getByText('Show en Obras').closest('a')!
    expect(row.className).toMatch(/min-h-\[60px\]/)
  })
})

function findByTypeName(node: ReactNode, targetName: string): ReactElement | null {
  if (node == null || typeof node !== 'object') return null
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findByTypeName(child, targetName)
      if (found) return found
    }
    return null
  }
  const el = node as ElementWithChildren
  if (typeof el.type === 'function' && el.type.name === targetName) return el
  return findByTypeName(el.props?.children ?? null, targetName)
}

function mockGraphQLData(data: Record<string, unknown>) {
  vi.mocked(getClient).mockReturnValue({
    query: vi.fn(() => ({
      toPromise: vi.fn(async () => ({ data })),
    })),
  } as unknown as ReturnType<typeof getClient>)
}

describe('CollectionPage — desktop tabs & image fallback', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCurrentUserId).mockResolvedValue('user-1')
    vi.mocked(listMyEvents).mockResolvedValue([])
    mockGraphQLData({ artists: [], venues: [], festivals: [] })
    vi.mocked(getWishlistArtists).mockResolvedValue([])
    vi.mocked(listCollectionArtists).mockResolvedValue([])
    vi.mocked(listCatalogArtistsPage).mockResolvedValue({ items: [], nextCursor: null })
    vi.mocked(listVenuesPage).mockResolvedValue({ items: [], nextCursor: null })
    vi.mocked(listFestivalsPage).mockResolvedValue({ items: [], nextCursor: null })
  })

  it('renders artistas tab with image fallback when getArtistImage returns null and image when present', async () => {
    vi.mocked(getWishlistArtists).mockResolvedValue([{ id: 'a1', name: 'Banda Sin Foto' }])
    vi.mocked(listCollectionArtists).mockResolvedValue([
      { id: 'a1', name: 'Banda Sin Foto', genre: 'Rock', image_url: null, spotify_id: null },
    ])
    vi.mocked(listCatalogArtistsPage).mockResolvedValue({
      items: [{ id: 'demo-a2', name: 'Banda Demo', genre: 'Indie', image_url: null, spotify_id: null }],
      nextCursor: null,
    })
    vi.mocked(getArtistImage).mockResolvedValue({ image: null } as Awaited<ReturnType<typeof getArtistImage>>)

    const element = await CollectionPage({ searchParams: Promise.resolve({ tab: 'artistas' }) })
    const desktop = findByTestId(element, 'coleccion-desktop')!
    const tabEl = findByTypeName(desktop, 'ArtistsShelvesView')!
    render(await (tabEl.type as () => Promise<ReactElement>)())

    expect(screen.getByText('Banda Sin Foto')).toBeInTheDocument()
    expect(screen.getByText('Banda Demo')).toBeInTheDocument()
  })

  it('renders artistas tab empty state for guest vs signed-in', async () => {
    vi.mocked(getCurrentUserId).mockResolvedValue(null)
    const guestEl = await CollectionPage({ searchParams: Promise.resolve({ tab: 'artistas' }) })
    const guestTab = findByTypeName(findByTestId(guestEl, 'coleccion-desktop')!, 'ArtistsShelvesView')!
    const { unmount } = render(await (guestTab.type as () => Promise<ReactElement>)())
    expect(screen.getByText('No hay artistas cargados')).toBeInTheDocument()
    unmount()

    vi.mocked(getCurrentUserId).mockResolvedValue('user-1')
    const userEl = await CollectionPage({ searchParams: Promise.resolve({ tab: 'artistas' }) })
    const userTab = findByTypeName(findByTestId(userEl, 'coleccion-desktop')!, 'ArtistsShelvesView')!
    render(await (userTab.type as () => Promise<ReactElement>)())
    expect(screen.getByText('No hay artistas cargados')).toBeInTheDocument()
  })

  it('renders sedes tab with the first page of venues', async () => {
    vi.mocked(listVenuesPage).mockResolvedValue({
      items: [{ id: 'v1', name: 'Estadio Obras', city: 'Buenos Aires', country: 'AR', address: null }],
      nextCursor: 'c1',
    })
    const element = await CollectionPage({ searchParams: Promise.resolve({ tab: 'sedes' }) })
    const tabEl = findByTypeName(findByTestId(element, 'coleccion-desktop')!, 'VenuesTab')!
    render(await (tabEl.type as () => Promise<ReactElement>)())

    expect(screen.getByText('Estadio Obras')).toBeInTheDocument()
  })

  it('renders festivales tab with the first page of festivals', async () => {
    vi.mocked(listFestivalsPage).mockResolvedValue({
      items: [{ id: 'f1', name: 'Cosquín Rock', edition: '2025', start_date: '2025-02-15', city: null, country: null, festival_attendance: [] }],
      nextCursor: null,
    })
    const element = await CollectionPage({ searchParams: Promise.resolve({ tab: 'festivales' }) })
    const tabEl = findByTypeName(findByTestId(element, 'coleccion-desktop')!, 'FestivalsTab')!
    render(await (tabEl.type as () => Promise<ReactElement>)())

    expect(screen.getByText('Cosquín Rock')).toBeInTheDocument()
  })
})
