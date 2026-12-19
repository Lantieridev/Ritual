// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { GoogleCalendarSection } from './GoogleCalendarSection'
import { SyncToCalendarButton } from './SyncToCalendarButton'
import { en } from '@/src/core/i18n/dictionaries/en'

vi.mock('@/src/core/i18n/client', () => ({
    useDictionary: () => en,
}))

describe('GoogleCalendarSection', () => {
    beforeEach(() => {
        vi.restoreAllMocks()
    })

    it('renders connect link when not connected', () => {
        render(<GoogleCalendarSection initialConnected={false} />)
        expect(screen.getByText(en.googleCalendar.notConnected)).toBeTruthy()
        const link = screen.getByRole('link', { name: en.googleCalendar.connect })
        expect(link.getAttribute('href')).toBe('/api/google-calendar/authorize')
    })

    it('renders disconnect button when connected and disconnects on click', async () => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue({
            json: async () => ({ data: { disconnectGoogleCalendar: { ok: true, error: null } } }),
        } as Response)

        render(<GoogleCalendarSection initialConnected={true} />)
        expect(screen.getByText(en.googleCalendar.connected)).toBeTruthy()

        fireEvent.click(screen.getByRole('button', { name: en.googleCalendar.disconnect }))
        await waitFor(() => {
            expect(screen.getByText(en.googleCalendar.notConnected)).toBeTruthy()
        })
    })
})

describe('SyncToCalendarButton', () => {
    beforeEach(() => {
        vi.restoreAllMocks()
    })

    it('renders profile link when not connected', () => {
        render(<SyncToCalendarButton eventId="event-1" isConnected={false} />)
        const link = screen.getByRole('link', { name: en.googleCalendar.connectHint })
        expect(link.getAttribute('href')).toBe('/profile')
    })

    it('syncs event to Google Calendar when connected', async () => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue({
            json: async () => ({ data: { syncEventToGoogleCalendar: { ok: true, error: null } } }),
        } as Response)

        render(<SyncToCalendarButton eventId="event-1" isConnected={true} />)
        fireEvent.click(screen.getByRole('button', { name: en.googleCalendar.syncButton }))

        await waitFor(() => {
            expect(screen.getByRole('button', { name: en.googleCalendar.synced })).toBeTruthy()
        })
    })
})
