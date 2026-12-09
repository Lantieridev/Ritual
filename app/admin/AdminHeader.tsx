'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useDictionary } from '@/src/core/i18n/client'
import { routes } from '@/src/core/lib/routes'

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ritual-red-hover'

/** Admin top bar: inline links on desktop, a collapsed menu on phones. */
export function AdminHeader({ pendingCount }: { pendingCount: number }) {
  const t = useDictionary().adminDiscovered
  const pathname = usePathname() ?? ''
  const [open, setOpen] = useState(false)

  const links = [
    { href: routes.admin.moderation.artists, label: t.nav.artists },
    { href: routes.admin.moderation.venues, label: t.nav.venues },
    { href: routes.admin.moderation.events, label: t.nav.events },
    { href: routes.admin.featured, label: t.nav.featured },
    { href: routes.admin.discovered, label: t.navLabel, badge: pendingCount },
  ]

  const items = links.map((link) => {
    const active = pathname.startsWith(link.href)
    return (
      <li key={link.href}>
        <Link
          href={link.href}
          aria-current={active ? 'page' : undefined}
          onClick={() => setOpen(false)}
          className={`inline-flex min-h-11 md:min-h-6 items-center border-b-2 md:pb-1 font-label text-xs uppercase tracking-[0.18em] hover:text-ritual-white ${FOCUS} ${
            active ? 'border-ritual-red text-ritual-bone' : 'border-transparent text-ritual-gray-light'
          }`}
        >
          {link.label}
          {link.badge !== undefined && (
            <>
              <span aria-hidden className="whitespace-pre"> · {link.badge}</span>
              <span className="sr-only">
                {' '}
                {link.badge} {t.navBadgeLabel}
              </span>
            </>
          )}
        </Link>
      </li>
    )
  })

  return (
    <header className="relative border-b border-ritual-mobile-ghost pt-[env(safe-area-inset-top)]">
      <div className="flex h-[4.5rem] items-center justify-between gap-8 px-[18px] md:justify-start md:px-8">
        <Link
          href={routes.home}
          className={`inline-flex min-h-6 items-center font-display text-[22px] tracking-[0.05em] text-ritual-bone md:text-2xl ${FOCUS}`}
        >
          RITU<span className="text-ritual-red">AL</span>
        </Link>
        <nav aria-label={t.nav.label} className="hidden md:block">
          <ul className="flex gap-[22px]">{items}</ul>
        </nav>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className={`min-h-11 font-label text-ritual-micro uppercase tracking-[0.18em] text-ritual-gray-light md:hidden ${FOCUS}`}
        >
          {t.nav.menu}
        </button>
      </div>
      {open && (
        <nav
          aria-label={t.nav.label}
          className="absolute inset-x-0 top-full z-40 border-b border-ritual-mobile-ghost bg-ritual-panel px-[18px] py-2 md:hidden"
        >
          <ul className="flex flex-col">{items}</ul>
        </nav>
      )}
    </header>
  )
}
