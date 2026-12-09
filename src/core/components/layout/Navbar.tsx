'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { routes } from '@/src/core/lib/routes'

import { NotificationBell } from '@/src/domains/notifications/components'
import { ProfileDropdown } from './ProfileDropdown'
import { GlobalSearch } from './GlobalSearch'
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
 * Header global sticky. Mobile: una sola fila fina — logo a la izquierda,
 * búsqueda y avisos a la derecha (las secciones viven en MobileTabBar y
 * "Cargar show" vive dentro de Inicio y Archivo). Desktop: logo, las
 * secciones como links, campo de búsqueda real, avisos y avatar.
 */
export function Navbar({ user, unreadNotifications = 0 }: NavbarProps) {
    const pathname = usePathname() ?? ''

    const navLinks = user
        ? [...PUBLIC_NAV_LINKS, ...AUTHENTICATED_NAV_LINKS]
        : [...PUBLIC_NAV_LINKS, ...GUEST_NAV_LINKS]

    function isActive(href: string) {
        if (href === '/') return pathname === '/'
        return pathname.startsWith(href)
    }

    return (
        <header className="fixed top-0 inset-x-0 z-50 pt-[env(safe-area-inset-top)] border-b border-ritual-border-subtle bg-ritual-panel/90 backdrop-blur-md">
            <div className="max-w-7xl mx-auto h-12 md:h-16 px-4 md:px-8 flex items-center justify-between gap-3 md:gap-8">
                <Link
                    href={routes.home}
                    className="font-display text-xl tracking-[0.06em] uppercase text-ritual-bone hover:text-ritual-gray-light-3 transition-colors shrink-0 min-h-[44px] md:min-h-[24px] inline-flex items-center"
                >
                    RITU<span className="text-ritual-red-hover">AL</span>
                </Link>

                {/* Secciones: solo desktop (mobile usa MobileTabBar) */}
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

                <div className="shrink-0 flex items-center gap-1 md:gap-3">
                    <GlobalSearch />
                    {user ? (
                        <>
                            <NotificationBell unreadCount={unreadNotifications} />
                            <div className="hidden md:block">
                                <ProfileDropdown user={user} />
                            </div>
                        </>
                    ) : (
                        <Link
                            href={routes.login}
                            className="hidden md:inline-flex font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text hover:text-white transition-colors min-h-[36px] items-center px-2"
                        >
                            Ingresar
                        </Link>
                    )}
                </div>
            </div>
        </header>
    )
}
