import Link from 'next/link'
import { routes } from '@/src/core/lib/routes'

interface NotificationBellProps {
    unreadCount: number
}

export function NotificationBell({ unreadCount }: NotificationBellProps) {
    const label = unreadCount > 0 ? `Avisos, ${unreadCount} sin leer` : 'Avisos'
    return (
        <Link
            href={routes.notifications}
            aria-label={label}
            className="relative inline-flex items-center justify-center min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] text-ritual-bone md:text-ritual-gray-text hover:text-white hover:bg-ritual-surface transition-colors"
        >
            <svg className="w-5 h-5 md:w-4 md:h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
            </svg>
            {unreadCount > 0 && (
                <span
                    data-testid="notification-badge"
                    aria-hidden="true"
                    className="absolute top-1 right-0 md:-top-0.5 md:-right-0.5 min-w-4 h-4 px-1 rounded-full bg-ritual-red text-ritual-bone font-label text-ritual-micro leading-4 text-center"
                >
                    {unreadCount > 9 ? '9+' : unreadCount}
                </span>
            )}
        </Link>
    )
}
