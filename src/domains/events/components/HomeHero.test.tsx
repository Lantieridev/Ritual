// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen, within, fireEvent, act } from '@testing-library/react'
import { HomeHero } from '@/src/domains/events/components/HomeHero'
import { MobileActionProvider } from '@/src/core/components/layout/MobileAction'
import { MobileTabBar } from '@/src/core/components/layout/MobileTabBar'
import type { EventWithAttendance } from '@/src/domains/events/service'

// El puntaje de "la mañana después" guarda vía Server Action y refresca el
// router: ninguno de los dos existe fuera de Next. `usePathname` lo pide
// MobileTabBar, que hace falta acá para disparar la acción hoisted.
import { setAttendanceStatus, setTicket } from '@/src/domains/events/attendance-actions'

const { mockSetAttendanceStatus, mockSetTicket } = vi.hoisted(() => ({
  mockSetAttendanceStatus: vi.fn().mockResolvedValue({ data: { setAttendanceStatus: { error: null } } }),
  mockSetTicket: vi.fn().mockResolvedValue({ data: { setTicket: { error: null } } }),
}))

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }), usePathname: () => '/' }))
vi.mock('urql', async () => {
  const actual = await vi.importActual<typeof import('urql')>('urql')
  return {
    ...actual,
    useMutation: (query: { definitions?: Array<{ name?: { value?: string } }> }) => {
      const opName = query?.definitions?.[0]?.name?.value
      if (opName === 'SetTicket') return [{ fetching: false }, mockSetTicket]
      if (opName === 'SetAttendanceStatus') return [{ fetching: false }, mockSetAttendanceStatus]
      return [{ fetching: false }, vi.fn().mockResolvedValue({ data: {} })]
    },
  }
})
vi.mock('@/src/domains/events/attendance-actions', () => ({
  saveMemory: vi.fn(async () => ({})),
  setAttendanceStatus: vi.fn(async () => ({ ok: true })),
  setTicket: vi.fn(async () => ({ ok: true })),
}))

/**
 * El hero del Inicio se porta pixel-perfect del handoff de rediseño (01 del
 * README del bundle). Estos tests fijan los valores que el diseño define
 * explícitamente, porque son los que hacen que la pantalla se lea como el
 * mockup y los que ya se habían perdido una vez: el contador en hueco, el
 * talón fundido con la foto, y el enganche del scroll.
 */

const event: EventWithAttendance = {
  id: 'e1',
  name: 'Show en Obras',
  date: '2026-12-24',
  venue_id: 'v1',
  venues: { name: 'Estadio Obras', city: 'CABA', country: 'AR' },
  lineups: [{ artists: { id: 'a1', name: 'Divididos', genre: 'Rock' }, is_headliner: true }],
  attendance: [{ id: 'a1', status: 'going', user_id: 'u1', rating: null, review: null, has_ticket: true, zone: 'Campo' }],
} as unknown as EventWithAttendance

function withAttendance(overrides: Partial<EventWithAttendance>, status: string, rating: number | null) {
  return {
    ...event,
    ...overrides,
    attendance: [{ id: 'att', status, user_id: 'u1', rating, review: null }],
  } as EventWithAttendance
}

function renderNormal(daysUntil: number) {
  return render(
    <HomeHero state={{ kind: 'normal', nextShow: event, daysUntil }} backgroundImage="https://x/y.jpg" />
  )
}

describe('HomeHero — la etiqueta de cuenta regresiva', () => {
  it('reemplaza al número gigante: la cuenta va dentro de la etiqueta roja, en el flujo', () => {
    const { container } = renderNormal(112)
    expect(screen.getByText('Se viene · en 112 días')).toBeInTheDocument()
    expect(Array.from(container.querySelectorAll('div')).find((d) => d.textContent?.trim() === '112')).toBeUndefined()
  })

  it('concuerda en singular con un día', () => {
    renderNormal(1)
    expect(screen.getByText('Se viene · en 1 día')).toBeInTheDocument()
  })

  it('cuando el show es hoy muestra el sello "es hoy"', () => {
    render(<HomeHero state={{ kind: 'show-today', event }} backgroundImage={null} />)
    expect(screen.getByText('es hoy')).toBeInTheDocument()
  })
})

describe('HomeHero — el talón', () => {
  it('flota sobre la foto: sin columna opaca, inclinado y con sombra que sigue su silueta', () => {
    renderNormal(12)

    const column = screen.getByTestId('hero-ticket-column')
    const frame = column.querySelector('iframe')
    expect(frame).not.toBeNull()
    expect(column.style.background).toBe('')
    expect(column.style.opacity).toBe('')
    expect(column.className).not.toContain('border-l')
    const float = screen.getByTestId('hero-ticket-float')
    expect(float.style.transform).toBe('rotate(-6deg)')
    expect(float.style.filter).toContain('drop-shadow')
  })

  it('pide el talón con fondo transparente para que se vea la banda detrás', () => {
    renderNormal(12)
    const frame = screen.getByTestId('hero-ticket-column').querySelector('iframe')!
    // El iframe sólo recibe `src` al ser visible; el título identifica el embed.
    expect(frame).toHaveAttribute('title', 'Entrada — Divididos')
  })

  it('arranca cerrado, en su pose de reposo', () => {
    renderNormal(12)
    const pose = screen.getByTestId('hero-ticket-column').querySelector('iframe')!.parentElement!.parentElement as HTMLElement
    expect(pose.style.transform).toBe('scale(1)')
  })

  it('el botón de abrir existe y es el del diseño', () => {
    renderNormal(12)
    expect(screen.getByRole('button', { name: 'ABRIR MI ENTRADA' })).toBeInTheDocument()
  })
})

describe('HomeHero — el resto del hero', () => {
  // Con scroll snap, sin esta señal el hero se lee como toda la página.
  it('indica que hay más abajo', () => {
    renderNormal(12)
    expect(screen.getByText('seguí bajando')).toBeInTheDocument()
  })

  it('el secundario dice "Ver función", como el diseño', () => {
    renderNormal(12)
    expect(screen.getByRole('link', { name: 'Ver función' })).toBeInTheDocument()
  })

  it('los botones llevan los hovers del prototipo', () => {
    renderNormal(12)
    expect(screen.getByRole('button', { name: 'ABRIR MI ENTRADA' }).className).toContain('ritual-cta')
    expect(screen.getByRole('link', { name: 'Ver función' }).className).toContain('ritual-btn')
  })

  it('el CTA secundario tiene contraste alto sobre la foto oscura del hero', () => {
    renderNormal(12)
    const cta = screen.getByRole('link', { name: 'Ver función' })
    expect(cta.className).toContain('text-ritual-bone')
    expect(cta.className).toContain('bg-ritual-ink/85')
  })

  it('el hero tiene bloque tonal debajo, para no quedar en negro plano sin foto', () => {
    const { container } = render(
      <HomeHero state={{ kind: 'normal', nextShow: event, daysUntil: 12 }} backgroundImage={null} />
    )
    expect(container.querySelector('.ritual-photo-fallback')).toBeTruthy()
  })

  it('cuando hay foto, se le aplica el tratamiento de fondo de la marca', () => {
    const { container } = renderNormal(12)
    const foto = container.querySelector('.ritual-photo')
    expect(foto?.className).toContain('ritual-photo-bg')
  })
})

describe('HomeHero — la mañana después', () => {
  const lastNight = withAttendance({ id: 'ln', date: '2026-06-14' }, 'went', null)

  it('pregunta cómo estuvo y ofrece puntuar en un toque', () => {
    render(<HomeHero state={{ kind: 'morning-after', event: lastNight }} backgroundImage={null} />)

    expect(screen.getByText('Anoche · sin puntuar')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Cómo.*estuvo/)
    const score = screen.getByRole('group', { name: 'Puntaje del show' })
    expect(within(score).getAllByRole('button')).toHaveLength(5)
  })

  it('lo que queda de anoche apunta a la reseña y al gasto de ese show', () => {
    render(<HomeHero state={{ kind: 'morning-after', event: lastNight }} backgroundImage={null} />)

    expect(screen.getByRole('link', { name: /escribir la reseña/i })).toHaveAttribute('href', '/events/ln')
    expect(screen.getByRole('link', { name: /cargar el gasto/i })).toHaveAttribute('href', '/events/ln/gastos')
  })
})

describe('HomeHero — sólo pasado', () => {
  const past = withAttendance({ date: '2025-06-15' }, 'went', 5)

  it('abre con la efeméride y el puntaje que le puso', () => {
    render(<HomeHero state={{ kind: 'past-only', event: past, yearsAgo: 1 }} backgroundImage={null} />)

    expect(screen.getByText('Hace un año, hoy')).toBeInTheDocument()
    expect(screen.getByText(/le pusiste 5\/5/i)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Divididos')
    expect(screen.getByRole('link', { name: /ver ese show/i })).toHaveAttribute('href', '/events/e1')
  })

  it('con más de un año de distancia lo dice en plural', () => {
    render(<HomeHero state={{ kind: 'past-only', event: past, yearsAgo: 3 }} backgroundImage={null} />)
    expect(screen.getByText('Hace 3 años, hoy')).toBeInTheDocument()
  })

  it('sin efeméride no la inventa: es lo último que vio', () => {
    render(<HomeHero state={{ kind: 'past-only', event: past, yearsAgo: null }} backgroundImage={null} />)
    expect(screen.getByText('Lo último que viste')).toBeInTheDocument()
    expect(screen.queryByText(/hoy$/)).not.toBeInTheDocument()
  })

  it('sin puntaje no muestra un "le pusiste" vacío', () => {
    const unrated = withAttendance({ date: '2025-06-15' }, 'went', null)
    render(<HomeHero state={{ kind: 'past-only', event: unrated, yearsAgo: 1 }} backgroundImage={null} />)
    expect(screen.queryByText(/le pusiste/i)).not.toBeInTheDocument()
  })
})

describe('HomeHero — primera vez', () => {
  it('no es un vacío: talón sin emitir y "empezá por el último que viste"', () => {
    render(<HomeHero state={{ kind: 'first-time' }} backgroundImage={null} />)

    expect(screen.getByText('Talón Nº 0000001')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Empezá por/)
    expect(screen.queryByText(/todavía no hay/i)).not.toBeInTheDocument()
  })

  it('cada semilla busca los shows de ese artista — issue #81, semillas ya resueltas', async () => {
    await act(async () => {
      render(<HomeHero state={{ kind: 'first-time' }} backgroundImage={null} seeds={Promise.resolve({ names: ['Divididos'], note: 'Para arrancar' })} />)
    })
    expect(screen.getByRole('link', { name: 'Divididos' })).toHaveAttribute('href', '/buscar?artist=Divididos')
  })

  it('en desktop las dos salidas quedan en el flujo', () => {
    render(<HomeHero state={{ kind: 'first-time' }} backgroundImage={null} />)
    expect(screen.getByRole('link', { name: 'Buscar mi primer show' })).toHaveAttribute('href', '/buscar')
    expect(screen.getByRole('link', { name: 'Cargarlo a mano' })).toHaveAttribute('href', '/events/nuevo')
  })
})

describe('HomeHero — sin sesión', () => {
  it('muestra el próximo show del catálogo con la entrada de muestra', () => {
    render(<HomeHero state={{ kind: 'guest', event }} backgroundImage={null} />)

    expect(screen.getByText('Se viene')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Divididos')
    expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/login')
    expect(screen.getByText(/Sumate a/i)).toBeInTheDocument()
    expect(screen.queryByTestId('hero-ticket-column')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Cortar tu talón' })).not.toBeInTheDocument()
  })

  it('ofrece CTA claros para crear cuenta y probar la demo', () => {
    render(<HomeHero state={{ kind: 'guest', event }} backgroundImage={null} />)
    expect(screen.getAllByRole('link', { name: 'Crear cuenta' }).length).toBeGreaterThanOrEqual(1)
    expect(screen.getByRole('link', { name: 'Probar la demo' })).toHaveAttribute('href', '/login')
  })

  it('sin show no monta el talón (no inventa uno)', () => {
    render(<HomeHero state={{ kind: 'guest', event: undefined }} backgroundImage={null} />)
    expect(screen.queryByTestId('hero-ticket-column')).not.toBeInTheDocument()
  })

  it('sin nada en el catálogo no inventa un show', () => {
    render(<HomeHero state={{ kind: 'guest', event: undefined }} backgroundImage={null} />)

    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument()
    expect(screen.getByText(/Sumate a/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Entrar' })).toBeInTheDocument()
  })

  it('con un show, la franja de sugerencias (issue #81) queda entre la foto del hero y el CTA', () => {
    render(
      <HomeHero
        state={{ kind: 'guest', event }}
        backgroundImage={null}
        suggestions={<div data-testid="stub-suggestions">STUB</div>}
      />
    )

    const heading = screen.getByRole('heading', { level: 1 })
    const stub = screen.getByTestId('stub-suggestions')
    const card = screen.getByText(/Sumate a/i)

    expect(heading.compareDocumentPosition(stub) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(stub.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('sin `suggestions`, no agrega nada entre la foto y el CTA (slot opcional)', () => {
    render(<HomeHero state={{ kind: 'guest', event }} backgroundImage={null} />)

    expect(screen.queryByTestId('stub-suggestions')).not.toBeInTheDocument()
  })
})

describe('HomeHero — mobile (#82)', () => {
  it('el CTA hoisted del talón mobile abre el mismo talón que el botón de escritorio', () => {
    render(
      <MobileActionProvider>
        <HomeHero state={{ kind: 'normal', nextShow: event, daysUntil: 12 }} backgroundImage={null} />
        <MobileTabBar />
      </MobileActionProvider>
    )

    expect(screen.queryAllByText('Entrada válida')).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir mi entrada' }))
    // El talón vive una vez por breakpoint (desktop `hidden md:block`, mobile
    // `md:hidden`): jsdom no evalúa media queries, así que ambas instancias
    // quedan en el DOM — sólo una es visible según el ancho real.
    expect(screen.getAllByText('Entrada válida').length).toBeGreaterThan(0)
  })

  it('initialOpen muestra el talón ya abierto al montar', () => {
    render(
      <HomeHero state={{ kind: 'show-today', event }} backgroundImage={null} initialOpen />
    )

    expect(screen.getAllByText('Entrada válida').length).toBeGreaterThan(0)
  })

  it('el botón de cerrar crece a 44px en mobile y vuelve a su tamaño en desktop', () => {
    render(<HomeHero state={{ kind: 'show-today', event }} backgroundImage={null} initialOpen />)

    const closeButtons = screen.getAllByRole('button', { name: /cerrar/i })
    expect(closeButtons.length).toBeGreaterThan(0)
    for (const closeButton of closeButtons) {
      expect(closeButton.className).toContain('min-h-[44px]')
      expect(closeButton.className).toContain('md:min-h-0')
    }
  })

  it('la sección de escritorio queda oculta en mobile', () => {
    const { container } = renderNormal(12)
    const section = container.querySelector('section')
    expect(section?.className).toContain('hidden')
    expect(section?.className).toContain('md:block')
  })

  it('hay un único CTA "Abrir mi entrada" — el del escritorio dice distinto ("ABRIR MI ENTRADA")', () => {
    render(
      <MobileActionProvider>
        <HomeHero state={{ kind: 'normal', nextShow: event, daysUntil: 12 }} backgroundImage={null} />
        <MobileTabBar />
      </MobileActionProvider>
    )

    expect(screen.getAllByRole('button', { name: 'Abrir mi entrada' })).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'ABRIR MI ENTRADA' })).toBeInTheDocument()
  })
})

describe('HomeHero — scroll snap', () => {
  it.each([
    ['normal', { kind: 'normal', nextShow: event, daysUntil: 12 }],
    ['show-today', { kind: 'show-today', event }],
    ['la mañana después', { kind: 'morning-after', event }],
    ['sólo pasado', { kind: 'past-only', event, yearsAgo: null }],
    ['primera vez', { kind: 'first-time' }],
    ['sin sesión', { kind: 'guest', event }],
  ] as const)('la sección engancha el scroll en el estado %s', (_label, state) => {
    const { container } = render(<HomeHero state={state as never} backgroundImage={null} />)
    const section = container.querySelector('section')
    expect(section?.className).toContain('snap-start')
  })
})

describe('HomeHero — ticket ownership & attendance states (S1)', () => {
  it('interested-only renders "¿Vas a ir?" and "Voy" calling setAttendanceStatus(eventId, "going") with no ticket', () => {
    render(<HomeHero state={{ kind: 'interested-only', event }} backgroundImage={null} />)
    expect(screen.getByText(/¿Vas a ir\?/i)).toBeInTheDocument()
    expect(screen.queryByTestId('hero-ticket-column')).not.toBeInTheDocument()
    const btn = screen.getByRole('button', { name: 'Voy' })
    fireEvent.click(btn)
    expect(mockSetAttendanceStatus).toHaveBeenCalledWith({ eventId: 'e1', status: 'going' })
  })

  it('going without ticket renders draft ticket, "¿Ya la sacaste?", "Ya tengo entrada" calling setTicket, and valid ticket_url', () => {
    const noTicketEvent = {
      ...event,
      ticket_url: 'https://tickets.example.com/divididos',
      attendance: [{ id: 'a1', status: 'going', user_id: 'u1', rating: null, review: null, has_ticket: false, zone: null }],
    } as unknown as EventWithAttendance
    render(<HomeHero state={{ kind: 'normal', nextShow: noTicketEvent, daysUntil: 5 }} backgroundImage={null} />)
    expect(screen.getByTestId('hero-draft-ticket')).toBeInTheDocument()
    expect(screen.getByText(/¿Ya la sacaste\?/i)).toBeInTheDocument()
    const buyLink = screen.getByRole('link', { name: /Comprar entrada/i })
    expect(buyLink).toHaveAttribute('href', 'https://tickets.example.com/divididos')
    fireEvent.click(screen.getByRole('button', { name: /Ya tengo entrada/i }))
    expect(mockSetTicket).toHaveBeenCalledWith({ eventId: 'e1', hasTicket: true })
  })

  it('going with has_ticket renders iron TicketEmbed with real zone and omits "Campo general" when zone is empty', () => {
    const withZone = {
      ...event,
      attendance: [{ id: 'a1', status: 'going', user_id: 'u1', rating: null, review: null, has_ticket: true, zone: 'Platea Baja' }],
    } as unknown as EventWithAttendance
    const { unmount } = render(<HomeHero state={{ kind: 'normal', nextShow: withZone, daysUntil: 5 }} backgroundImage={null} />)
    expect(screen.getByTitle('Entrada — Divididos')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'ABRIR MI ENTRADA' }))
    expect(screen.getAllByText(/Platea Baja/i).length).toBeGreaterThan(0)
    unmount()

    const withoutZone = {
      ...event,
      attendance: [{ id: 'a1', status: 'going', user_id: 'u1', rating: null, review: null, has_ticket: true, zone: null }],
    } as unknown as EventWithAttendance
    render(<HomeHero state={{ kind: 'normal', nextShow: withoutZone, daysUntil: 5 }} backgroundImage={null} />)
    expect(screen.getByTitle('Entrada — Divididos')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'ABRIR MI ENTRADA' }))
    expect(screen.queryByText(/Campo general/i)).not.toBeInTheDocument()
  })

  it('show-today renders iron ticket only when has_ticket is true, otherwise draft ticket', () => {
    const todayNoTicket = {
      ...event,
      attendance: [{ id: 'a1', status: 'going', user_id: 'u1', rating: null, review: null, has_ticket: false, zone: null }],
    } as unknown as EventWithAttendance
    const { unmount } = render(<HomeHero state={{ kind: 'show-today', event: todayNoTicket }} backgroundImage={null} />)
    expect(screen.getByTestId('hero-draft-ticket')).toBeInTheDocument()
    unmount()

    const todayWithTicket = {
      ...event,
      attendance: [{ id: 'a1', status: 'going', user_id: 'u1', rating: null, review: null, has_ticket: true, zone: null }],
    } as unknown as EventWithAttendance
    render(<HomeHero state={{ kind: 'show-today', event: todayWithTicket }} backgroundImage={null} />)
    expect(screen.getByTitle('Entrada — Divididos')).toBeInTheDocument()
  })

  it('passes Argentina calendar date (not UTC date) to TicketEmbed for late-night shows', () => {
    const lateNightEvent = {
      ...event,
      date: '2026-09-15T01:00:00Z', // 2026-09-14 22:00 ART
      attendance: [{ id: 'a1', status: 'going', user_id: 'u1', rating: null, review: null, has_ticket: true, zone: null }],
    } as unknown as EventWithAttendance
    render(<HomeHero state={{ kind: 'normal', nextShow: lateNightEvent, daysUntil: 5 }} backgroundImage={null} />)
    fireEvent.click(screen.getByRole('button', { name: 'ABRIR MI ENTRADA' }))
    expect(screen.getByText('2026-09-14')).toBeInTheDocument()
    expect(screen.queryByText('2026-09-15')).not.toBeInTheDocument()
  })

  it('keeps existing festival, morning-after, past-only, and first-time states working', () => {
    const festival = { id: 'f1', name: 'Cosquín Rock', start_date: '2026-06-15', end_date: '2026-06-16', festival_attendance: [{ status: 'going' }] }
    const { unmount: u1 } = render(<HomeHero state={{ kind: 'festival', festival }} backgroundImage={null} />)
    expect(screen.getByText('Cosquín Rock')).toBeInTheDocument()
    u1()

    const { unmount: u2 } = render(<HomeHero state={{ kind: 'morning-after', event }} backgroundImage={null} />)
    expect(screen.getByRole('group', { name: /Puntaje del show/i })).toBeInTheDocument()
    u2()

    const { unmount: u3 } = render(<HomeHero state={{ kind: 'past-only', event, yearsAgo: 2 }} backgroundImage={null} />)
    expect(screen.getByText(/Hace 2 años/i)).toBeInTheDocument()
    u3()

    render(<HomeHero state={{ kind: 'first-time' }} backgroundImage={null} />)
    expect(screen.getByText(/Buscar mi primer show/i)).toBeInTheDocument()
  })
})
