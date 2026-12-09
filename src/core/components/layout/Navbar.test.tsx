// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import type { User } from '@supabase/supabase-js'

let mockPathname = '/'
const mockPush = vi.fn()

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ push: mockPush }),
}))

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

  it('ofrece cargar un show desde la nav, solo con sesión', () => {
    render(<Navbar user={{ email: 'martin@example.com' } as User} />)
    expect(screen.getByRole('link', { name: /cargar show/i })).toHaveAttribute('href', '/events/nuevo')

    cleanup()
    render(<Navbar user={null} />)
    expect(screen.queryByRole('link', { name: /cargar show/i })).not.toBeInTheDocument()
  })

  it('no duplica la wishlist en la nav', () => {
    render(<Navbar user={{ email: 'martin@example.com' } as User} />)
    expect(screen.queryByRole('link', { name: 'Wishlist' })).not.toBeInTheDocument()
  })

  it('opens global search dialog via button, / or Ctrl+K, closes on Escape, and submits to /buscar', () => {
    mockPush.mockClear()
    render(<Navbar user={null} />)

    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }))
    expect(screen.getByRole('dialog', { name: 'Buscar en Ritual' })).toBeInTheDocument()

    const input = screen.getByRole('searchbox', { name: 'Buscar shows, artistas o sedes' })
    fireEvent.change(input, { target: { value: 'Bandalos' } })
    fireEvent.submit(input.closest('form')!)
    expect(mockPush).toHaveBeenCalledWith('/buscar?q=Bandalos')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.keyDown(window, { key: '/' })
    expect(screen.getByRole('dialog', { name: 'Buscar en Ritual' })).toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(screen.getByRole('dialog', { name: 'Buscar en Ritual' })).toBeInTheDocument()
  })
})
