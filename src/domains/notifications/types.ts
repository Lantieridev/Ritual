export const NOTIFICATION_TYPES = ['moderation_rejected', 'post_show_reminder', 'day_before_reminder', 'admin_message', 'artist_event_announced', 'weekly_upcoming_digest'] as const

export type NotificationType = (typeof NOTIFICATION_TYPES)[number]

export interface ChannelPreference {
    inApp: boolean
    email: boolean
}

/** Applies when the user never touched the setting: every channel on. */
export const DEFAULT_CHANNELS: ChannelPreference = { inApp: true, email: true }

export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, { label: string; description: string }> = {
    moderation_rejected: {
        label: 'Entrada rechazada',
        description: 'Cuando un moderador rechaza algo que subiste, con el motivo.',
    },
    post_show_reminder: {
        label: 'Recordatorio post-show',
        description: 'Un solo aviso con todo lo que falta cargar de un show.',
    },
    day_before_reminder: {
        label: 'Recordatorio día previo',
        description: 'Un aviso el día anterior con el lugar, la hora y el setlist esperado.',
    },
    admin_message: {
        label: 'Mensajes del equipo',
        description: 'Avisos directos de un administrador sobre tu cuenta.',
    },
    artist_event_announced: {
        label: 'Nuevo show de un artista seguido',
        description: 'Cuando un artista de tu wishlist anuncia un show futuro.',
    },
    weekly_upcoming_digest: {
        label: 'Resumen semanal de próximos shows',
        description: 'Un resumen semanal con próximos shows de artistas que seguís o ya viste.',
    },
}

export function isNotificationType(value: string): value is NotificationType {
    return (NOTIFICATION_TYPES as readonly string[]).includes(value)
}

export function resolveChannels(row: { in_app: boolean; email: boolean } | null | undefined): ChannelPreference {
    if (!row) return DEFAULT_CHANNELS
    return { inApp: row.in_app, email: row.email }
}
