import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { getViewer } from '@/src/core/auth/session'
import { isDemoAccount } from '@/src/core/auth/demo-flag'
import { getAppBaseUrl } from '@/src/core/lib/app-url'
import { buildGoogleCalendarAuthUrl } from '@/src/domains/google-calendar/service'

export const GOOGLE_CALENDAR_STATE_COOKIE = 'google_calendar_oauth_state'

export async function GET() {
    const baseUrl = getAppBaseUrl()
    const viewer = await getViewer()
    if (viewer.kind !== 'authenticated') {
        return NextResponse.redirect(`${baseUrl}/login`)
    }
    if (isDemoAccount(viewer.user)) {
        return NextResponse.redirect(`${baseUrl}/profile?gcal=error`)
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
