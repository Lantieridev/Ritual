import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
    encryptToken,
    decryptToken,
    buildGoogleCalendarAuthUrl,
    getGoogleCalendarStatus,
    connectGoogleCalendar,
    disconnectGoogleCalendar,
    syncEventToGoogleCalendar,
} from './service'
import { googleCalendarClient, GoogleOAuthTokenRevokedError } from './client'
import { getViewer } from '@/src/core/auth/session'
import { findEventById } from '@/src/domains/events/service'

vi.mock('server-only', () => ({}))

vi.mock('@/src/core/auth/session', () => ({
    getViewer: vi.fn(),
}))

vi.mock('@/src/domains/events/service', () => ({
    findEventById: vi.fn(),
}))

vi.mock('@/src/core/lib/app-url', () => ({
    getAppBaseUrl: () => 'https://ritual.app',
}))

vi.mock('./client', async (importOriginal) => {
    const actual = await importOriginal<typeof import('./client')>()
    return {
        ...actual,
        googleCalendarClient: {
            exchangeCodeForTokens: vi.fn(),
            revokeToken: vi.fn(),
            refreshAccessToken: vi.fn(),
            insertEvent: vi.fn(),
            updateEvent: vi.fn(),
        },
    }
})

const mockSingle = vi.fn()
const mockEq = vi.fn()
const mockSelect = vi.fn()
const mockUpsert = vi.fn()
const mockInsert = vi.fn()
const mockDelete = vi.fn()
const mockFrom = vi.fn()

vi.mock('@supabase/supabase-js', () => ({
    createClient: vi.fn(() => ({
        from: mockFrom,
    })),
}))

describe('google-calendar service', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        process.env.GOOGLE_CALENDAR_ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
        process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = 'test-client-id'
        process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co'
        process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key'

        mockFrom.mockImplementation(() => ({
            select: mockSelect,
            upsert: mockUpsert,
            insert: mockInsert,
            delete: mockDelete,
        }))
        mockSelect.mockImplementation(() => ({ eq: mockEq }))
        mockEq.mockImplementation(() => ({
            eq: mockEq,
            single: mockSingle,
        }))
        mockDelete.mockImplementation(() => ({ eq: mockEq }))
    })

    it('encrypts and decrypts refresh tokens with AES-256-GCM', () => {
        const token = '1//0g-refresh-token-secret'
        const encrypted = encryptToken(token)
        expect(encrypted).not.toBe(token)
        expect(encrypted.split(':')).toHaveLength(3)
        expect(decryptToken(encrypted)).toBe(token)
    })

    it('builds Google OAuth authorization URL with calendar.events write scope and state', () => {
        const url = new URL(buildGoogleCalendarAuthUrl('https://ritual.app/api/google-calendar/callback', 'csrf-state-123'))
        expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth')
        expect(url.searchParams.get('client_id')).toBe('test-client-id')
        expect(url.searchParams.get('redirect_uri')).toBe('https://ritual.app/api/google-calendar/callback')
        expect(url.searchParams.get('scope')).toBe('https://www.googleapis.com/auth/calendar.events')
        expect(url.searchParams.get('access_type')).toBe('offline')
        expect(url.searchParams.get('prompt')).toBe('consent')
        expect(url.searchParams.get('state')).toBe('csrf-state-123')
    })

    it('returns false for getGoogleCalendarStatus when unauthenticated', async () => {
        vi.mocked(getViewer).mockResolvedValue({ kind: 'anonymous', userId: null, user: null })
        expect(await getGoogleCalendarStatus()).toBe(false)
    })

    it('returns true for getGoogleCalendarStatus when link exists', async () => {
        vi.mocked(getViewer).mockResolvedValue({
            kind: 'authenticated',
            userId: 'user-1',
            user: { id: 'user-1', app_metadata: {} } as never,
        })
        mockSingle.mockResolvedValue({ data: { user_id: 'user-1' }, error: null })
        expect(await getGoogleCalendarStatus()).toBe(true)
    })

    it('blocks the shared demo account from status, connect, disconnect, and sync (#436)', async () => {
        vi.mocked(getViewer).mockResolvedValue({
            kind: 'authenticated',
            userId: 'demo-1',
            user: { id: 'demo-1', app_metadata: { is_demo: true } } as never,
        })

        expect(await getGoogleCalendarStatus()).toBe(false)
        expect((await connectGoogleCalendar('code', 'https://ritual.app/cb')).error).toBeTruthy()
        expect((await disconnectGoogleCalendar()).error).toBeTruthy()
        expect((await syncEventToGoogleCalendar('event-1')).error).toBeTruthy()
        expect(googleCalendarClient.exchangeCodeForTokens).not.toHaveBeenCalled()
        expect(mockFrom).not.toHaveBeenCalled()
    })

    it('connects Google Calendar and stores encrypted refresh token', async () => {
        vi.mocked(getViewer).mockResolvedValue({
            kind: 'authenticated',
            userId: 'user-1',
            user: { id: 'user-1', app_metadata: {} } as never,
        })
        vi.mocked(googleCalendarClient.exchangeCodeForTokens).mockResolvedValue({
            access_token: 'access-123',
            refresh_token: 'refresh-123',
        })
        mockUpsert.mockResolvedValue({ error: null })

        const result = await connectGoogleCalendar('auth-code', 'https://ritual.app/api/google-calendar/callback')
        expect(result).toEqual({})
        expect(mockUpsert).toHaveBeenCalledWith(
            expect.objectContaining({
                user_id: 'user-1',
                refresh_token: expect.any(String),
            })
        )
        const storedToken = mockUpsert.mock.calls[0][0].refresh_token
        expect(decryptToken(storedToken)).toBe('refresh-123')
    })

    it('disconnects Google Calendar, revokes token with Google, and deletes link', async () => {
        vi.mocked(getViewer).mockResolvedValue({
            kind: 'authenticated',
            userId: 'user-1',
            user: { id: 'user-1', app_metadata: {} } as never,
        })
        const encrypted = encryptToken('refresh-123')
        mockSingle.mockResolvedValue({ data: { refresh_token: encrypted }, error: null })
        vi.mocked(googleCalendarClient.revokeToken).mockResolvedValue(undefined)
        mockEq.mockReturnValueOnce({ single: mockSingle }).mockResolvedValueOnce({ error: null })

        const result = await disconnectGoogleCalendar()
        expect(result).toEqual({})
        expect(googleCalendarClient.revokeToken).toHaveBeenCalledWith('refresh-123')
    })

    it('inserts a new Google Calendar event when syncing for the first time', async () => {
        vi.mocked(getViewer).mockResolvedValue({
            kind: 'authenticated',
            userId: 'user-1',
            user: { id: 'user-1', app_metadata: {} } as never,
        })
        const encrypted = encryptToken('refresh-123')
        mockSingle
            .mockResolvedValueOnce({ data: { refresh_token: encrypted }, error: null })
            .mockResolvedValueOnce({ data: null, error: { code: 'PGRST116' } })
        vi.mocked(findEventById).mockResolvedValue({
            id: 'event-1',
            name: 'Radiohead',
            date: '2026-12-25T21:00:00.000Z',
            time_known: true,
            venues: { name: 'Movistar Arena', city: 'Buenos Aires' },
            lineups: [{ artists: { name: 'Radiohead' } }],
        } as never)
        vi.mocked(googleCalendarClient.refreshAccessToken).mockResolvedValue('new-access')
        vi.mocked(googleCalendarClient.insertEvent).mockResolvedValue('gcal-event-1')
        mockInsert.mockResolvedValue({ error: null })

        const result = await syncEventToGoogleCalendar('event-1')
        expect(result).toEqual({})
        expect(googleCalendarClient.insertEvent).toHaveBeenCalledWith(
            'new-access',
            expect.objectContaining({
                summary: 'Radiohead',
                start: { dateTime: '2026-12-25T21:00:00.000Z' },
            })
        )
        expect(mockInsert).toHaveBeenCalledWith({
            user_id: 'user-1',
            event_id: 'event-1',
            google_event_id: 'gcal-event-1',
        })
    })

    it('updates an existing Google Calendar event when already synced', async () => {
        vi.mocked(getViewer).mockResolvedValue({
            kind: 'authenticated',
            userId: 'user-1',
            user: { id: 'user-1', app_metadata: {} } as never,
        })
        const encrypted = encryptToken('refresh-123')
        mockSingle
            .mockResolvedValueOnce({ data: { refresh_token: encrypted }, error: null })
            .mockResolvedValueOnce({ data: { google_event_id: 'gcal-event-1' }, error: null })
        vi.mocked(findEventById).mockResolvedValue({
            id: 'event-1',
            name: 'Radiohead',
            date: '2026-12-26T21:00:00.000Z',
            time_known: true,
            venues: { name: 'Movistar Arena', city: 'Buenos Aires' },
            lineups: [{ artists: { name: 'Radiohead' } }],
        } as never)
        vi.mocked(googleCalendarClient.refreshAccessToken).mockResolvedValue('new-access')
        vi.mocked(googleCalendarClient.updateEvent).mockResolvedValue(undefined)

        const result = await syncEventToGoogleCalendar('event-1')
        expect(result).toEqual({})
        expect(googleCalendarClient.updateEvent).toHaveBeenCalledWith(
            'new-access',
            'gcal-event-1',
            expect.objectContaining({
                summary: 'Radiohead',
                start: { dateTime: '2026-12-26T21:00:00.000Z' },
            })
        )
        expect(googleCalendarClient.insertEvent).not.toHaveBeenCalled()
    })

    it('returns an error instead of silent success when Google Calendar is not connected (#436)', async () => {
        vi.mocked(getViewer).mockResolvedValue({
            kind: 'authenticated',
            userId: 'user-1',
            user: { id: 'user-1', app_metadata: {} } as never,
        })
        mockSingle.mockResolvedValueOnce({ data: null, error: { code: 'PGRST116' } })

        const result = await syncEventToGoogleCalendar('event-1')
        expect(result.error).toBeTruthy()
    })

    it('keeps google_calendar_links on transient refresh errors and deletes it only on invalid_grant (#436)', async () => {
        vi.mocked(getViewer).mockResolvedValue({
            kind: 'authenticated',
            userId: 'user-1',
            user: { id: 'user-1', app_metadata: {} } as never,
        })
        const encrypted = encryptToken('refresh-123')
        vi.mocked(findEventById).mockResolvedValue({
            id: 'event-1',
            name: 'Radiohead',
            date: '2026-12-25T21:00:00.000Z',
            time_known: true,
            venues: { name: 'Movistar Arena', city: 'Buenos Aires' },
            lineups: [{ artists: { name: 'Radiohead' } }],
        } as never)

        mockSingle.mockResolvedValueOnce({ data: { refresh_token: encrypted }, error: null })
        vi.mocked(googleCalendarClient.refreshAccessToken).mockRejectedValueOnce(new Error('503 Service Unavailable'))

        const transientResult = await syncEventToGoogleCalendar('event-1')
        expect(transientResult.error).toBeTruthy()
        expect(mockDelete).not.toHaveBeenCalled()

        mockSingle.mockResolvedValueOnce({ data: { refresh_token: encrypted }, error: null })
        vi.mocked(googleCalendarClient.refreshAccessToken).mockRejectedValueOnce(
            new GoogleOAuthTokenRevokedError('invalid_grant')
        )

        const revokedResult = await syncEventToGoogleCalendar('event-1')
        expect(revokedResult.error).toBeTruthy()
        expect(mockDelete).toHaveBeenCalledTimes(1)
    })

    it('sends all-day date payload when event has unknown time (#436)', async () => {
        vi.mocked(getViewer).mockResolvedValue({
            kind: 'authenticated',
            userId: 'user-1',
            user: { id: 'user-1', app_metadata: {} } as never,
        })
        const encrypted = encryptToken('refresh-123')
        mockSingle
            .mockResolvedValueOnce({ data: { refresh_token: encrypted }, error: null })
            .mockResolvedValueOnce({ data: null, error: { code: 'PGRST116' } })
        vi.mocked(findEventById).mockResolvedValue({
            id: 'event-allday',
            name: 'Show sin hora',
            date: '2027-05-10',
            time_known: false,
            venues: { name: 'Obras', city: 'Buenos Aires' },
            lineups: [],
        } as never)
        vi.mocked(googleCalendarClient.refreshAccessToken).mockResolvedValue('new-access')
        vi.mocked(googleCalendarClient.insertEvent).mockResolvedValue('gcal-allday')
        mockInsert.mockResolvedValue({ error: null })

        const result = await syncEventToGoogleCalendar('event-allday')
        expect(result).toEqual({})
        expect(googleCalendarClient.insertEvent).toHaveBeenCalledWith(
            'new-access',
            expect.objectContaining({
                start: { date: '2027-05-10' },
                end: { date: '2027-05-11' },
            })
        )
    })
})
