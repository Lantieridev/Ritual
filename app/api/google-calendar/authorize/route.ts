import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { getCurrentUserId } from '@/src/core/auth/session'
import { getAppBaseUrl } from '@/src/core/lib/app-url'
import { buildGoogleCalendarAuthUrl } from '@/src/domains/google-calendar/service'

export const GOOGLE_CALENDAR_STATE_COOKIE = 'google_calendar_oauth_state'

export async function GET() {
    const baseUrl = getAppBaseUrl()
    const userId = await getCurrentUserId()
    if (!userId) {
        return NextResponse.redirect(`${baseUrl}/login`)
    }

    const state = crypto.randomBytes(32).toString('hex')
    const redirectUri = `${baseUrl}/api/google-calendar/callback`
    const authUrl = buildGoogleCalendarAuthUrl(redirectUri, state)

    const response = NextResponse.redirect(authUrl)
    response.cookies.set(GOOGLE_CALENDAR_STATE_COOKIE, state, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 600,
    })
    return response
}
