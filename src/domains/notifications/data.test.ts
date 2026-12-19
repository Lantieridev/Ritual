import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockCreateClient = vi.fn()

vi.mock('@/src/core/lib/supabase/server', () => ({
  createClient: () => mockCreateClient(),
}))

import {
  listNotifications,
  countUnread,
  markRead,
  listPreferenceRows,
  upsertPreference,
} from '@/src/domains/notifications/data'

function makeQueryBuilder(result: { data?: unknown; count?: number | null; error: unknown }) {
  const builder: Record<string, unknown> = {}
  const chain = () => builder
  builder.select = vi.fn(chain)
  builder.update = vi.fn(chain)
  builder.upsert = vi.fn(() => Promise.resolve(result))
  builder.eq = vi.fn(chain)
  builder.is = vi.fn(chain)
  builder.in = vi.fn(chain)
  builder.order = vi.fn(chain)
  builder.limit = vi.fn(chain)
  builder.then = (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve(result).then(onFulfilled, onRejected)
  return builder
}

describe('notifications data', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('listNotifications maps rows to camelCase NotificationItem and defaults null payload', async () => {
    const rows = [
      {
        id: 'n1',
        type: 'day_before_reminder',
        title: 'Show tomorrow',
        body: 'Doors at 20:00',
        payload: null,
        read_at: null,
        created_at: '2026-05-01T10:00:00Z',
      },
    ]
    const qb = makeQueryBuilder({ data: rows, error: null })
    const fromMock = vi.fn(() => qb)
    mockCreateClient.mockResolvedValue({ from: fromMock })

    const result = await listNotifications('user-1', 10)

    expect(fromMock).toHaveBeenCalledWith('notifications')
    expect(qb.eq).toHaveBeenCalledWith('user_id', 'user-1')
    expect(qb.eq).toHaveBeenCalledWith('in_app', true)
    expect(qb.limit).toHaveBeenCalledWith(10)
    expect(result).toEqual([
      {
        id: 'n1',
        type: 'day_before_reminder',
        title: 'Show tomorrow',
        body: 'Doors at 20:00',
        payload: {},
        readAt: null,
        createdAt: '2026-05-01T10:00:00Z',
      },
    ])
  })

  it('countUnread returns 0 when count is null and throws on error', async () => {
    const okQb = makeQueryBuilder({ count: null, error: null })
    mockCreateClient.mockResolvedValue({ from: vi.fn(() => okQb) })
    expect(await countUnread('user-1')).toBe(0)

    const errQb = makeQueryBuilder({ count: null, error: new Error('db fail') })
    mockCreateClient.mockResolvedValue({ from: vi.fn(() => errQb) })
    await expect(countUnread('user-1')).rejects.toThrow('db fail')
  })

  it('markRead scopes by ids only when ids are provided', async () => {
    const qbAll = makeQueryBuilder({ error: null })
    mockCreateClient.mockResolvedValue({ from: vi.fn(() => qbAll) })
    await markRead('user-1')
    expect(qbAll.in).not.toHaveBeenCalled()

    const qbSome = makeQueryBuilder({ error: null })
    mockCreateClient.mockResolvedValue({ from: vi.fn(() => qbSome) })
    await markRead('user-1', ['n1', 'n2'])
    expect(qbSome.in).toHaveBeenCalledWith('id', ['n1', 'n2'])
  })

  it('listPreferenceRows returns rows and upsertPreference writes with onConflict', async () => {
    const prefRows = [{ type: 'day_before_reminder', in_app: true, email: false }]
    const listQb = makeQueryBuilder({ data: prefRows, error: null })
    mockCreateClient.mockResolvedValue({ from: vi.fn(() => listQb) })
    expect(await listPreferenceRows('user-1')).toEqual(prefRows)

    const upsertQb = makeQueryBuilder({ error: null })
    const fromMock = vi.fn(() => upsertQb)
    mockCreateClient.mockResolvedValue({ from: fromMock })
    await upsertPreference('user-1', 'day_before_reminder', { inApp: false, email: true })

    expect(fromMock).toHaveBeenCalledWith('notification_preferences')
    expect(upsertQb.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: 'user-1',
        type: 'day_before_reminder',
        in_app: false,
        email: true,
      }),
      { onConflict: 'user_id,type' },
    )
  })
})
