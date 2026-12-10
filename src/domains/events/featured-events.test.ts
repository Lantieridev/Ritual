import { beforeEach, describe, expect, it, vi } from 'vitest'

const select = vi.fn()

vi.mock('server-only', () => ({}))
vi.mock('@/src/core/lib/supabase/server', () => ({
  createClient: async () => ({ from: () => ({ select }) }),
}))

import { listActiveFeaturedEvents } from '@/src/domains/events/featured-events'

// Columns that exist on public.events in production. PostgREST rejects the
// whole query when the embed asks for a column that does not exist, and the
// public hero then silently falls back to sample data.
const EVENTS_COLUMNS = new Set([
  'id', 'name', 'date', 'venue_id', 'created_at', 'ticket_url', 'status',
  'created_by', 'poster_url', 'time_known', 'is_demo',
])

function chain(result: { data: unknown; error: unknown }) {
  const query = {
    eq: () => query,
    order: () => query,
    then: (resolve: (value: unknown) => unknown) => resolve(result),
  }
  return query
}

function topLevelEventColumns(selectArg: string): string[] {
  const inner = selectArg.slice(selectArg.indexOf('events (') + 'events ('.length, selectArg.lastIndexOf(')'))
  let depth = 0
  let current = ''
  const columns: string[] = []
  for (const char of inner) {
    if (char === '(') depth += 1
    if (char === ')') depth -= 1
    if (char === ',' && depth === 0) {
      columns.push(current)
      current = ''
    } else {
      current += char
    }
  }
  columns.push(current)
  return columns.map((c) => c.trim()).filter((c) => c && !c.includes('('))
}

describe('listActiveFeaturedEvents', () => {
  beforeEach(() => {
    select.mockReset()
  })

  it('only asks for event columns that exist on public.events', async () => {
    select.mockReturnValue(chain({ data: [], error: null }))
    await listActiveFeaturedEvents()

    const columns = topLevelEventColumns(select.mock.calls[0][0] as string)
    expect(columns.length).toBeGreaterThan(0)
    expect(columns.filter((c) => !EVENTS_COLUMNS.has(c))).toEqual([])
  })

  it('returns the featured events in order', async () => {
    const event = { id: 'e1', name: 'Noche 1', date: '2027-04-16T23:30:00Z', lineups: [] }
    select.mockReturnValue(chain({ data: [{ display_order: 0, events: event }, { display_order: 1, events: null }], error: null }))

    await expect(listActiveFeaturedEvents()).resolves.toEqual([event])
  })

  it('logs the error and returns no events when the query fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    select.mockReturnValue(chain({ data: null, error: { message: 'column events.price does not exist' } }))

    await expect(listActiveFeaturedEvents()).resolves.toEqual([])
    expect(consoleError).toHaveBeenCalled()
    consoleError.mockRestore()
  })
})
