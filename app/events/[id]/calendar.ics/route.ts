import { NextResponse } from 'next/server'
import { findEventById } from '@/src/domains/events/service'
import { buildEventIcs, icsFileName } from '@/src/domains/events/ics'
import { routes } from '@/src/core/lib/routes'

interface RouteContext {
  params: Promise<{ id: string }>
}

/** Downloads a single show as an .ics file that any calendar app can import. */
export async function GET(request: Request, { params }: RouteContext) {
  const { id } = await params
  const event = await findEventById(id)
  if (!event) return new NextResponse('Not found', { status: 404 })

  const url = new URL(routes.events.detail(event.id), request.url).toString()
  return new NextResponse(buildEventIcs(event, url), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${icsFileName(event)}"`,
      'Cache-Control': 'private, no-cache',
    },
  })
}
