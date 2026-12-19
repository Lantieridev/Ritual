import crypto from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { getAppBaseUrl } from '@/src/core/lib/app-url'
import { connectGoogleCalendar } from '@/src/domains/google-calendar/service'
import { GOOGLE_CALENDAR_STATE_COOKIE } from '../authorize/route'

function statesMatch(expected: string, actual: string): boolean {
    const a = Buffer.from(expected, 'utf8')
    const b = Buffer.from(actual, 'utf8')
    if (a.length !== b.length) return false
    return crypto.timingSafeEqual(a, b)
}

export async function GET(request: NextRequest) {
    const baseUrl = getAppBaseUrl()
    const { searchParams } = new URL(request.url)
    const code = searchParams.get('code')
    const state = searchParams.get('state')
    const expectedState = request.cookies.get(GOOGLE_CALENDAR_STATE_COOKIE)?.value

    const redirectWithStatus = (status: 'connected' | 'error') => {
        const res = NextResponse.redirect(`${baseUrl}/profile?gcal=${status}`)
        res.cookies.delete(GOOGLE_CALENDAR_STATE_COOKIE)
        return res
    }

    if (!code || !state || !expectedState || !statesMatch(expectedState, state)) {
        return redirectWithStatus('error')
    }

    const redirectUri = `${baseUrl}/api/google-calendar/callback`
    const result = await connectGoogleCalendar(code, redirectUri)

    if (result.error) {
        return redirectWithStatus('error')
    }

    return redirectWithStatus('connected')
}
