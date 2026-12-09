"use client";

import Link from 'next/link'
import { routes } from '@/src/core/lib/routes'
import { useDictionary } from '@/src/core/i18n'
import { LanguageSwitcher } from './LanguageSwitcher'

/** The author's profiles: Ritual doubles as a portfolio piece. */
const SOCIAL_LINKS = [
    { label: 'Instagram', href: 'https://www.instagram.com/martin.lantieri/' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/martin-lantieri/' },
    { label: 'GitHub', href: 'https://github.com/Lantieridev' },
]

const linkClass =
    'inline-flex items-center min-h-[44px] md:min-h-6 font-label text-ritual-micro text-ritual-gray-text hover:text-ritual-bone uppercase tracking-[0.14em] transition-colors'

/**
 * Footer global minimalista.
 * Se renderiza en app/layout.tsx debajo de {children}.
 * Es el último punto de la página en toda la app, así que en mobile lleva el
 * aire de `--ritual-mobile-clearance` (globals.css): sin él quedaría tapado
 * detrás del talón fijo y de la acción principal, si la pantalla tiene una.
 */
export function Footer() {
    const dict = useDictionary()
    const footerLinks = [
        { label: dict.layout.nav.buscar, href: routes.events.search },
        { label: dict.layout.footer.archivo, href: routes.collection },
    ]
    return (
        <footer className="border-t border-ritual-border-subtle bg-ritual-panel pb-[var(--ritual-mobile-clearance)] md:pb-0">
            <div className="max-w-7xl mx-auto px-6 md:px-8 py-4 md:py-8 flex flex-col sm:flex-row items-center justify-between gap-2 md:gap-4">
                <p className="font-label text-ritual-micro text-ritual-gray-text tracking-[0.14em] uppercase">
                    © {new Date().getFullYear()} RITUAL · Martín Lantieri
                </p>
                <nav aria-label="Secciones" className="flex items-center gap-4">
                    {footerLinks.map(({ label, href }) => (
                        <Link
                            key={href}
                            href={href}
                            className={linkClass}
                        >
                            {label}
                        </Link>
                    ))}
                </nav>
                <div className="flex items-center gap-4">
                    <nav aria-label="Autor" className="flex items-center gap-4">
                        {SOCIAL_LINKS.map(({ label, href }) => (
                            <a
                                key={href}
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={linkClass}
                            >
                                {label}
                            </a>
                        ))}
                    </nav>
                    <LanguageSwitcher />
                </div>
            </div>
        </footer>
    )
}
