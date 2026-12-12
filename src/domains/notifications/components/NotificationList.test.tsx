// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { NotificationList } from './NotificationList'

const items = [
    { id: 'n1', type: 'post_show_reminder' as const, title: 'Te faltan datos', body: 'Puntuar el show\nEscribir la reseña', payload: {}, readAt: null, createdAt: '2026-09-19T10:00:00Z' },
    { id: 'n2', type: 'admin_message' as const, title: 'Hola', body: 'Texto', payload: {}, readAt: '2026-09-19T11:00:00Z', createdAt: '2026-09-18T10:00:00Z' },
    { id: 'n3', type: 'artist_event_announced' as const, title: 'Nuevo show', body: 'Show', payload: { eventId: 'event-1' }, readAt: null, createdAt: '2026-09-20T10:00:00Z' },
]

describe('NotificationList', () => {
    it('shows an empty state with a link to notification settings', () => {
        render(<NotificationList items={[]} />)

        expect(screen.getByText('No tenés avisos todavía.')).toBeInTheDocument()
        expect(screen.getByRole('link', { name: 'Configurar avisos' })).toHaveAttribute('href', '/notificaciones/ajustes')
    })

    it('renders title and body of each notification', () => {
        render(<NotificationList items={items} />)

        expect(screen.getByText('Te faltan datos')).toBeInTheDocument()
        expect(screen.getByText(/Puntuar el show/)).toBeInTheDocument()
        expect(screen.getByText('Hola')).toBeInTheDocument()
    })

    it('marks unread items so they can be told apart from read ones', () => {
        render(<NotificationList items={items} />)

        expect(screen.getByText('Te faltan datos').closest('li')).toHaveAttribute('data-unread', 'true')
        expect(screen.getByText('Hola').closest('li')).toHaveAttribute('data-unread', 'false')
    })

    it('links artist event announcements to their event page', () => {
        render(<NotificationList items={items} />)
        expect(screen.getByRole('link', { name: 'Nuevo show' })).toHaveAttribute('href', '/events/event-1')
    })
})
