import 'server-only'
import crypto from 'node:crypto'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { getViewer } from '@/src/core/auth/session'
import { isDemoAccount } from '@/src/core/auth/demo-flag'
import { getAppBaseUrl } from '@/src/core/lib/app-url'
import { hasTimeOfDay, isTimeKnown, toDateOnly } from '@/src/core/lib/dates'
import type { ActionResult } from '@/src/core/types'
import { findEventById } from '@/src/domains/events/service'
import {
    googleCalendarClient,
    GoogleOAuthTokenRevokedError,
    type GoogleCalendarEventPayload,
} from './client'

const ALGORITHM = 'aes-256-gcm'
const GOOGLE_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events'
const DAY_MS = 24 * 60 * 60 * 1000

type CalendarUser =
    | { kind: 'ok'; userId: string }
    | { kind: 'anonymous' }
    | { kind: 'demo' }

async function resolveCalendarUser(): Promise<CalendarUser> {
    const viewer = await getViewer()
    if (viewer.kind === 'unavailable') {
        throw new Error('No pudimos validar tu sesión. Revisá tu conexión e intentá de nuevo.')
    }
    if (viewer.kind !== 'authenticated') return { kind: 'anonymous' }
    if (isDemoAccount(viewer.user)) return { kind: 'demo' }
    return { kind: 'ok', userId: viewer.userId }
}

function nextDateOnly(dateOnly: string): string {
    const [y, m, d] = dateOnly.split('-').map(Number)
    return new Date(Date.UTC(y, m - 1, d) + DAY_MS).toISOString().slice(0, 10)
}

function buildCalendarTimeRange(
    eventDate: string,
    timeKnown?: boolean | null
): Pick<GoogleCalendarEventPayload, 'start' | 'end'> {
    const isBareDate = /^\d{4}-\d{2}-\d{2}$/.test(eventDate)
    const allDay = isBareDate || !hasTimeOfDay(eventDate) || !isTimeKnown(timeKnown)
    if (allDay) {
        const day = toDateOnly(eventDate)
        return { start: { date: day }, end: { date: nextDateOnly(day) } }
    }
    const startTime = new Date(eventDate)
    const endTime = new Date(startTime.getTime() + 3 * 60 * 60 * 1000)
    return {
        start: { dateTime: startTime.toISOString() },
        end: { dateTime: endTime.toISOString() },
    }
}

function getEncryptionKey(): Buffer {
    const key = process.env.GOOGLE_CALENDAR_ENCRYPTION_KEY
    if (!key || key.length !== 64) {
        throw new Error('GOOGLE_CALENDAR_ENCRYPTION_KEY must be 64 hex characters')
    }
    return Buffer.from(key, 'hex')
}

export function encryptToken(token: string): string {
    const iv = crypto.randomBytes(12)
    const cipher = crypto.createCipheriv(ALGORITHM, getEncryptionKey(), iv)
    let encrypted = cipher.update(token, 'utf8', 'hex')
    encrypted += cipher.final('hex')
    const authTag = cipher.getAuthTag().toString('hex')
    return `${iv.toString('hex')}:${authTag}:${encrypted}`
}

export function decryptToken(encryptedData: string): string {
    const [ivHex, authTagHex, encryptedText] = encryptedData.split(':')
    const iv = Buffer.from(ivHex, 'hex')
    const authTag = Buffer.from(authTagHex, 'hex')
    const decipher = crypto.createDecipheriv(ALGORITHM, getEncryptionKey(), iv)
    decipher.setAuthTag(authTag)
    let decrypted = decipher.update(encryptedText, 'hex', 'utf8')
    decrypted += decipher.final('utf8')
    return decrypted
}

function getServiceSupabase() {
    return createSupabaseClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
}

export function buildGoogleCalendarAuthUrl(redirectUri: string, state: string): string {
    const clientId = process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ''
    const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: GOOGLE_CALENDAR_SCOPE,
        access_type: 'offline',
        prompt: 'consent',
        state,
    })
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
}

export async function getGoogleCalendarStatus(): Promise<boolean> {
    const caller = await resolveCalendarUser()
    if (caller.kind !== 'ok') return false

    const supabase = getServiceSupabase()
    const { data, error } = await supabase
        .from('google_calendar_links')
        .select('user_id')
        .eq('user_id', caller.userId)
        .single()

    if (error || !data) return false
    return true
}

export async function disconnectGoogleCalendar(): Promise<ActionResult> {
    const caller = await resolveCalendarUser()
    if (caller.kind === 'anonymous') return { error: 'Not authenticated' }
    if (caller.kind === 'demo') return { error: 'Demo account cannot modify Google Calendar' }
    const userId = caller.userId

    const supabase = getServiceSupabase()

    const { data: linkData } = await supabase
        .from('google_calendar_links')
        .select('refresh_token')
        .eq('user_id', userId)
        .single()

    if (linkData?.refresh_token) {
        try {
            const token = decryptToken(linkData.refresh_token)
            await googleCalendarClient.revokeToken(token)
        } catch (error) {
            console.error('Failed to revoke Google Calendar token with Google', error)
        }
    }

    const { error } = await supabase
        .from('google_calendar_links')
        .delete()
        .eq('user_id', userId)

    if (error) {
        console.error('Failed to delete google_calendar_links', error)
        return { error: 'Could not disconnect Google Calendar' }
    }
    return {}
}

export async function connectGoogleCalendar(code: string, redirectUri: string): Promise<ActionResult> {
    const caller = await resolveCalendarUser()
    if (caller.kind === 'anonymous') return { error: 'Not authenticated' }
    if (caller.kind === 'demo') return { error: 'Demo account cannot connect Google Calendar' }
    const userId = caller.userId

    try {
        const tokens = await googleCalendarClient.exchangeCodeForTokens(code, redirectUri)
        if (!tokens.refresh_token) {
            return { error: 'No refresh token received. Please re-authorize.' }
        }

        const supabase = getServiceSupabase()
        const { error } = await supabase
            .from('google_calendar_links')
            .upsert({
                user_id: userId,
                refresh_token: encryptToken(tokens.refresh_token),
                updated_at: new Date().toISOString(),
            })

        if (error) {
            console.error('Failed to save google_calendar_links', error)
            return { error: 'Could not save Google Calendar connection' }
        }

        return {}
    } catch (err) {
        console.error('Failed to connect Google Calendar', err)
        return { error: 'Could not connect Google Calendar' }
    }
}

export async function syncEventToGoogleCalendar(eventId: string): Promise<ActionResult> {
    const caller = await resolveCalendarUser()
    if (caller.kind === 'anonymous') return { error: 'Not authenticated' }
    if (caller.kind === 'demo') return { error: 'Demo account cannot sync to Google Calendar' }
    const userId = caller.userId

    const supabase = getServiceSupabase()
    const { data: linkData, error: linkError } = await supabase
        .from('google_calendar_links')
        .select('refresh_token')
        .eq('user_id', userId)
        .single()

    if (linkError || !linkData) {
        return { error: 'Google Calendar is not connected' }
    }

    const event = await findEventById(eventId)
    if (!event) return { error: 'Event not found' }

    const mainArtist = event.lineups?.[0]?.artists?.name
    const summary = event.name || mainArtist || 'Show'
    const venueLabel = event.venues?.name || 'TBA'
    const eventUrl = `${getAppBaseUrl()}/events/${eventId}`
    const timeRange = buildCalendarTimeRange(event.date, event.time_known)

    const eventPayload: GoogleCalendarEventPayload = {
        summary,
        description: `Show: ${summary}\nVenue: ${venueLabel}\n${eventUrl}`,
        ...timeRange,
    }

    const refreshToken = decryptToken(linkData.refresh_token)

    let newAccessToken: string
    try {
        newAccessToken = await googleCalendarClient.refreshAccessToken(refreshToken)
    } catch (err) {
        const isRevoked =
            err instanceof GoogleOAuthTokenRevokedError ||
            (err instanceof Error && /invalid_grant/i.test(err.message))
        if (isRevoked) {
            console.error('Google Calendar refresh token revoked, removing link', err)
            await supabase.from('google_calendar_links').delete().eq('user_id', userId)
            return { error: 'Google Calendar connection expired or was revoked. Please reconnect.' }
        }
        console.error('Transient failure refreshing Google Calendar token', err)
        return { error: 'Could not reach Google Calendar right now. Please try again.' }
    }

    const { data: existingMapping } = await supabase
        .from('google_calendar_events')
        .select('google_event_id')
        .eq('user_id', userId)
        .eq('event_id', eventId)
        .single()

    try {
        if (existingMapping?.google_event_id) {
            await googleCalendarClient.updateEvent(newAccessToken, existingMapping.google_event_id, eventPayload)
        } else {
            const googleEventId = await googleCalendarClient.insertEvent(newAccessToken, eventPayload)
            await supabase
                .from('google_calendar_events')
                .insert({
                    user_id: userId,
                    event_id: eventId,
                    google_event_id: googleEventId,
                })
        }
        return {}
    } catch (err) {
        console.error('Failed to sync event to Google Calendar', err)
        return { error: 'Could not sync event to Google Calendar' }
    }
}
