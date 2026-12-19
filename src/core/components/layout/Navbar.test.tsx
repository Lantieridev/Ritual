// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react'
import type { User } from '@supabase/supabase-js'

let mockPathname = '/'
const mockPush = vi.fn()

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ push: mockPush }),
}))

const mockUrqlClient = {
  query: () => ({
    toPromise: vi.fn().mockResolvedValue({
      data: {
        searchSuggestions: { artists: [], upcoming: [] },
        searchOverlay: { shows: [], artists: [], venues: [] },
      },
    }),
  }),
}

vi.mock('urql', async (importOriginal) => {
  const actual = await importOriginal<typeof import('urql')>()
  return {
    ...actual,
    useClient: () => mockUrqlClient,
  }
})

import { Navbar } from '@/src/core/components/layout/Navbar'

describe('Navbar', () => {
  it('shows an "Ingresar" link when there is no user', () => {
    mockPathname = '/'
    render(<Navbar user={null} />)
    expect(screen.getByRole('link', { name: 'Ingresar' })).toHaveAttribute('href', '/login')
  })

  it('links guests to Wrapped in one click, and leaves it out for signed-in users', () => {
    mockPathname = '/'
    render(<Navbar user={null} />)
    expect(screen.getByRole('link', { name: 'Wrapped' })).toHaveAttribute('href', '/wrapped')
    cleanup()
    render(<Navbar user={{ email: 'martin@example.com' } as User} />)
    expect(screen.queryByRole('link', { name: 'Wrapped' })).not.toBeInTheDocument()
  })

  it('shows the profile dropdown trigger when a user is logged in', () => {
    mockPathname = '/'
    render(<Navbar user={{ email: 'martin@example.com' } as User} />)
    expect(screen.getByRole('button', { name: /martin/i })).toBeInTheDocument()
  })

  it('marks the nav link matching the current path as active', () => {
    mockPathname = '/coleccion'
    render(<Navbar user={null} />)
    expect(screen.getByRole('link', { name: 'Archivo' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Inicio' })).not.toHaveAttribute('aria-current')
  })

  it('only marks "Inicio" active on an exact match, not as a prefix of every other route', () => {
    mockPathname = '/stats'
    render(<Navbar user={null} />)
    expect(screen.getByRole('link', { name: 'Inicio' })).not.toHaveAttribute('aria-current')
    expect(screen.getByRole('link', { name: 'Números' })).toHaveAttribute('aria-current', 'page')
  })

  it('hides Perfil (account-specific, not shared catalog) for an anonymous visitor', () => {
    mockPathname = '/'
    render(<Navbar user={null} />)
    expect(screen.queryByRole('link', { name: 'Gastos' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Perfil' })).not.toBeInTheDocument()
  })

  it('shows Perfil once there is a logged-in user', () => {
    mockPathname = '/stats'
    render(<Navbar user={{ email: 'martin@example.com' } as User} />)
    expect(screen.queryByRole('link', { name: 'Gastos' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Perfil' })).toHaveAttribute('href', '/profile')
  })

  it('no longer carries the "Cargar show" CTA in the header (it lives in Inicio and Archivo)', () => {
    render(<Navbar user={{ email: 'martin@example.com' } as User} />)
    expect(screen.queryByRole('link', { name: /cargar show/i })).not.toBeInTheDocument()
  })

  it('shows notifications (with badge) as the only mobile extra, and only with a session', () => {
    render(<Navbar user={{ email: 'martin@example.com' } as User} unreadNotifications={3} />)
    expect(screen.getByRole('link', { name: 'Avisos, 3 sin leer' })).toBeInTheDocument()
    cleanup()
    render(<Navbar user={null} />)
    expect(screen.queryByRole('link', { name: /avisos/i })).not.toBeInTheDocument()
  })

  it('no duplica la wishlist en la nav', () => {
    render(<Navbar user={{ email: 'martin@example.com' } as User} />)
    expect(screen.queryByRole('link', { name: 'Wishlist' })).not.toBeInTheDocument()
  })

  it('opens the full-screen search view from the icon, focuses the input and closes with the back arrow', () => {
    render(<Navbar user={null} />)

    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }))
    const dialog = screen.getByRole('dialog', { name: 'Buscar en Ritual' })
    expect(dialog).toBeInTheDocument()
    expect(dialog.className).not.toMatch(/backdrop-blur|bg-black/)

    const input = within(dialog).getByRole('combobox', { name: 'Buscar shows, artistas o sedes' })
    expect(input).toHaveFocus()
    expect(input).toHaveAttribute('aria-controls')

    fireEvent.click(within(dialog).getByRole('button', { name: 'Volver' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Buscar' })).toHaveFocus()
  })

  it('submits the typed query to /buscar with Enter and closes the view', () => {
    mockPush.mockClear()
    render(<Navbar user={null} />)
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }))
    const input = within(screen.getByRole('dialog')).getByRole('combobox')
    fireEvent.change(input, { target: { value: 'Bandalos' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(mockPush).toHaveBeenCalledWith('/buscar?tab=archivo&q=Bandalos')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('Escape closes the mobile view; "/" and Ctrl+K open it (no matchMedia = narrow screen not assumed)', () => {
    render(<Navbar user={null} />)
    const mq = vi.fn().mockReturnValue({ matches: false })
    vi.stubGlobal('matchMedia', mq)
    fireEvent.keyDown(window, { key: '/' })
    expect(screen.getByRole('dialog', { name: 'Buscar en Ritual' })).toBeInTheDocument()
    fireEvent.keyDown(within(screen.getByRole('dialog')).getByRole('combobox'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(screen.getByRole('dialog', { name: 'Buscar en Ritual' })).toBeInTheDocument()
    vi.unstubAllGlobals()
  })

  it('desktop: the header input is a real combobox that opens an anchored panel and closes on Escape / click outside', () => {
    render(<Navbar user={null} />)
    const input = screen.getByRole('combobox', { name: 'Buscar shows, artistas o sedes' })
    expect(input.parentElement?.className).toContain('lg:w-72')
    expect(input).toHaveAttribute('aria-expanded', 'false')
    fireEvent.focus(input)
    expect(input).toHaveAttribute('aria-expanded', 'true')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(input).toHaveAttribute('aria-expanded', 'false')
    fireEvent.focus(input)
    fireEvent.mouseDown(document.body)
    expect(input).toHaveAttribute('aria-expanded', 'false')
  })

  it('mobile search is never blank before typing: hint, shortcut chips and static fallback copy', () => {
    window.localStorage.clear()
    render(<Navbar user={null} />)
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Buscá un show, un artista o una sede.')).toBeInTheDocument()
    expect(within(dialog).getByRole('link', { name: 'En cartelera' })).toHaveAttribute('href', '/buscar?tab=cartelera&source=future')
    expect(within(dialog).getByRole('link', { name: 'Cerca tuyo' })).toHaveAttribute('href', '/buscar?tab=archivo&filtro=cerca')
    expect(within(dialog).getByRole('link', { name: 'Rock' })).toBeInTheDocument()
    expect(within(dialog).getByText(/Todavía no hay sugerencias/)).toBeInTheDocument()
  })

  it('desktop dropdown shows the same empty state when focused with nothing typed', () => {
    render(<Navbar user={null} />)
    fireEvent.focus(screen.getByRole('combobox'))
    expect(screen.getByRole('link', { name: 'Festivales' })).toHaveAttribute('href', '/buscar?tab=archivo&filtro=festivales')
  })
})
