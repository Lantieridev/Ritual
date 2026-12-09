'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { routes } from '@/src/core/lib/routes'
import { DemoLoginButton } from '@/src/domains/auth/components/DemoLoginButton'
import { useDictionary } from '@/src/core/i18n'

const HIDDEN_PREFIXES = ['/login', '/signup', '/forgot-password', '/reset-password', '/auth']

// These show the real public catalog, so the "sample data" notice would be false.
const REAL_CATALOG_PREFIXES = ['/buscar', '/search']
const REAL_DETAIL_PATTERN = /^[/](events|artists|venues|festivals)[/](?!demo-|nuevo)[^/]+/

export function isDemoBarHidden(pathname: string): boolean {
    if (REAL_DETAIL_PATTERN.test(pathname)) return true
    return [...HIDDEN_PREFIXES, ...REAL_CATALOG_PREFIXES]
        .some((path) => pathname === path || pathname.startsWith(`${path}/`))
}

export function DemoBar({ className = '', demoLogin = false }: { className?: string; demoLogin?: boolean }) {
    const pathname = usePathname() ?? ''
    const dict = useDictionary()
    if (isDemoBarHidden(pathname)) return null

    return (
        <div
            className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-2 bg-ritual-red px-4 py-2 text-ritual-white ${className}`}
            data-demo-bar
        >
            <p className="font-label text-ritual-micro tracking-[0.16em] uppercase leading-tight">
                <span className="font-bold">{dict.layout.demo.badge}</span>
                <span> · {dict.layout.demo.message}</span>
            </p>
            <Link
                href={routes.credits}
                className="ml-auto shrink-0 font-label text-ritual-micro tracking-[0.14em] uppercase underline underline-offset-2"
            >
                {dict.layout.demo.photos}
            </Link>
            {demoLogin && <DemoLoginButton variant="bar" />}
            <Link
                href={routes.signup}
                className="shrink-0 border border-ritual-white px-3 py-1 font-label text-ritual-micro tracking-[0.14em] uppercase hover:bg-ritual-white hover:text-ritual-red transition-colors"
            >
                {dict.layout.demo.createAccount}
            </Link>
        </div>
    )
}
