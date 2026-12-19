import Link from 'next/link'
import { routes } from '@/src/core/lib/routes'
import type { NotificationItem } from '../data'
import { routes as appRoutes } from '@/src/core/lib/routes'

interface NotificationListProps {
    items: readonly NotificationItem[]
}

export function NotificationList({ items }: NotificationListProps) {
    if (items.length === 0) {
        return (
            <div className="border border-ritual-border bg-ritual-panel p-6 space-y-3">
                <p className="font-body text-ritual-bone">No tenés avisos todavía.</p>
                <p className="font-body text-sm text-ritual-gray-text">
                    Acá vas a ver recordatorios de shows y novedades de tus artistas.
                </p>
                <Link
                    href={routes.notificationSettings}
                    className="inline-flex items-center min-h-[36px] font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-bone border border-ritual-border-2 px-4 py-2 hover:border-ritual-bone/60 transition-colors"
                >
                    Configurar avisos
                </Link>
            </div>
        )
    }

    return (
        <ul className="divide-y divide-white/10">
            {items.map((item) => (
                <li key={item.id} data-unread={item.readAt === null ? 'true' : 'false'} className="py-4 space-y-1">
                    <h3 className={item.readAt === null ? 'font-semibold text-ritual-bone' : 'text-ritual-gray-text'}>
                        {(item.type === 'artist_event_announced' || item.type === 'day_before_reminder') && typeof item.payload.eventId === 'string' ? (
                            <Link href={appRoutes.events.detail(item.payload.eventId)} className="hover:underline">{item.title}</Link>
                        ) : item.title}
                    </h3>
                    <p className="whitespace-pre-line text-sm text-ritual-gray-text">{item.body}</p>
                    <time dateTime={item.createdAt} className="block text-xs text-ritual-gray-text">
                        {new Date(item.createdAt).toLocaleString('es-AR', { dateStyle: 'medium', timeStyle: 'short' })}
                    </time>
                </li>
            ))}
        </ul>
    )
}
