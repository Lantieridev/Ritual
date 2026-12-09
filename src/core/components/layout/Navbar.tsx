'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { routes } from '@/src/core/lib/routes'

import { NotificationBell } from '@/src/domains/notifications/components'
import { ProfileDropdown } from './ProfileDropdown'
import type { User } from '@supabase/supabase-js'

const PUBLIC_NAV_LINKS = [
    { label: 'Inicio', href: routes.home },
    { label: 'Archivo', href: routes.collection },
    { label: 'Números', href: routes.stats },
]

// Wrapped es la pantalla más vistosa: sin sesión se llega en un click (con
// datos de muestra). Con sesión sigue colgando de Números / Perfil.
const GUEST_NAV_LINKS = [{ label: 'Wrapped', href: routes.wrapped }]

const AUTHENTICATED_NAV_LINKS = [
    { label: 'Perfil', href: routes.profile },
]

interface NavbarProps {
    user?: User | null
    unreadNotifications?: number
}

/**
 * Header global sticky (mobile + desktop) con búsqueda global (/ o Ctrl+K),
 * enlaces principales en desktop, CTA "+ Cargar show" y notificaciones.
 */
export function Navbar({ user, unreadNotifications = 0 }: NavbarProps) {
    const pathname = usePathname() ?? ''
    const router = useRouter()
    const [searchOpen, setSearchOpen] = useState(false)
    const [searchQuery, setSearchQuery] = useState('')
    const searchInputRef = useRef<HTMLInputElement>(null)
    const searchTriggerRef = useRef<HTMLButtonElement>(null)

    const navLinks = user
        ? [...PUBLIC_NAV_LINKS, ...AUTHENTICATED_NAV_LINKS]
        : [...PUBLIC_NAV_LINKS, ...GUEST_NAV_LINKS]

    function isActive(href: string) {
        if (href === '/') return pathname === '/'
        return pathname.startsWith(href)
    }

    useEffect(() => {
        function onKeyDown(e: KeyboardEvent) {
            const target = e.target as HTMLElement | null
            const isTyping =
                target?.tagName === 'INPUT' ||
                target?.tagName === 'TEXTAREA' ||
                target?.tagName === 'SELECT' ||
                target?.isContentEditable

            if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
                e.preventDefault()
                setSearchOpen((prev) => !prev)
                return
            }
            if (e.key === '/' && !isTyping && !e.metaKey && !e.ctrlKey && !e.altKey) {
                e.preventDefault()
                setSearchOpen(true)
                return
            }
            if (e.key === 'Escape' && searchOpen) {
                e.preventDefault()
                setSearchOpen(false)
                searchTriggerRef.current?.focus()
            }
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [searchOpen])

    useEffect(() => {
        if (searchOpen) {
            searchInputRef.current?.focus()
        }
    }, [searchOpen])

    function handleSearchSubmit(e: React.FormEvent) {
        e.preventDefault()
        const q = searchQuery.trim()
        setSearchOpen(false)
        router.push(q ? `${routes.events.search}?q=${encodeURIComponent(q)}` : routes.events.search)
    }

    return (
        <>
            <header className="fixed top-0 inset-x-0 z-50 h-14 md:h-16 border-b border-ritual-border-subtle bg-ritual-panel/90 backdrop-blur-md">
                <div className="max-w-7xl mx-auto h-full px-4 md:px-8 flex items-center justify-between gap-4 md:gap-8">
                    {/* Logo */}
                    <Link
                        href={routes.home}
                        className="font-display text-xl tracking-[0.06em] uppercase text-ritual-bone hover:text-ritual-gray-light-3 transition-colors shrink-0 min-h-[24px] inline-flex items-center"
                    >
                        RITU<span className="text-ritual-red-hover">AL</span>
                    </Link>

                    {/* Nav links — desktop only (mobile uses MobileTabBar) */}
                    <nav aria-label="Navegación principal" className="hidden md:flex relative flex-1 overflow-hidden">
                        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none pr-8">
                            {navLinks.map(({ label, href }) => {
                                const active = isActive(href)
                                return (
                                    <Link
                                        key={href}
                                        href={href}
                                        aria-current={active ? 'page' : undefined}
                                        className={`relative px-3 py-1.5 min-h-[32px] inline-flex items-center font-label text-ritual-micro tracking-[0.16em] uppercase transition-colors whitespace-nowrap ${
                                            active
                                                ? 'text-white bg-ritual-surface-high'
                                                : 'text-ritual-gray-text hover:text-white hover:bg-ritual-surface'
                                        }`}
                                    >
                                        {label}
                                        {active && (
                                            <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-ritual-red" />
                                        )}
                                    </Link>
                                )
                            })}
                        </div>
                        <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-ritual-panel to-transparent pointer-events-none" />
                    </nav>

                    {/* Auth & Global Search Section */}
                    <div className="shrink-0 flex items-center gap-2 sm:gap-4">
                        <button
                            ref={searchTriggerRef}
                            type="button"
                            onClick={() => setSearchOpen(true)}
                            aria-label="Buscar"
                            aria-expanded={searchOpen}
                            aria-haspopup="dialog"
                            title="Buscar (/ o Ctrl+K)"
                            className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] p-2 text-ritual-gray-text hover:text-white hover:bg-ritual-surface transition-colors"
                        >
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <circle cx="11" cy="11" r="8" />
                                <path d="m21 21-4.3-4.3" />
                            </svg>
                        </button>
                        {user && (
                            <Link
                                href={routes.events.new}
                                className="ritual-cta inline-flex items-center min-h-[36px] font-label text-ritual-micro tracking-[0.14em] uppercase bg-ritual-red text-ritual-bone px-3 sm:px-4 py-1.5 sm:py-2"
                            >
                                <span className="sm:hidden">+ Show</span>
                                <span className="hidden sm:inline">+ Cargar show</span>
                            </Link>
                        )}
                        {user ? (
                            <>
                                <NotificationBell unreadCount={unreadNotifications} />
                                <ProfileDropdown user={user} />
                            </>
                        ) : (
                            <Link
                                href={routes.login}
                                className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text hover:text-white transition-colors min-h-[36px] inline-flex items-center px-2"
                            >
                                Ingresar
                            </Link>
                        )}
                    </div>
                </div>
            </header>

            {searchOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Buscar en Ritual"
                    className="fixed inset-0 z-[60] flex items-start justify-center pt-20 px-4 bg-black/75 backdrop-blur-sm"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) {
                            setSearchOpen(false)
                            searchTriggerRef.current?.focus()
                        }
                    }}
                >
                    <form
                        onSubmit={handleSearchSubmit}
                        className="w-full max-w-lg bg-ritual-panel border border-ritual-border-subtle p-4 shadow-2xl flex items-center gap-3"
                    >
                        <svg className="w-4 h-4 text-ritual-gray-text shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <circle cx="11" cy="11" r="8" />
                            <path d="m21 21-4.3-4.3" />
                        </svg>
                        <input
                            ref={searchInputRef}
                            type="search"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Buscar shows, artistas, sedes..."
                            aria-label="Buscar shows, artistas o sedes"
                            className="flex-1 bg-transparent text-ritual-bone placeholder:text-ritual-gray-text text-sm focus:outline-none min-h-[36px]"
                        />
                        <button
                            type="submit"
                            className="font-label text-ritual-micro tracking-[0.14em] uppercase bg-ritual-red text-ritual-bone px-3 py-2 min-h-[36px]"
                        >
                            Buscar
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setSearchOpen(false)
                                searchTriggerRef.current?.focus()
                            }}
                            aria-label="Cerrar búsqueda"
                            className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] p-1.5 text-ritual-gray-text hover:text-white"
                        >
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M18 6 6 18" />
                                <path d="m6 6 12 12" />
                            </svg>
                        </button>
                    </form>
                </div>
            )}
        </>
    )
}
