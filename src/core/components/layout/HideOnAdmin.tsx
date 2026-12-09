'use client'

import { usePathname } from 'next/navigation'

/** The admin area brings its own header and bottom actions, so the public chrome stays out. */
export function isAdminRoute(pathname: string): boolean {
    return pathname === '/admin' || pathname.startsWith('/admin/') || pathname === '/dev/descubiertos'
}

export function HideOnAdmin({ children }: { children: React.ReactNode }) {
    const pathname = usePathname() ?? ''
    return isAdminRoute(pathname) ? null : <>{children}</>
}
