import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  uploadTicketPass,
  saveTicketDetails,
  getTicketPass,
  removeTicketPass,
} from './ticket-actions'

const VALID_EVENT_ID = '11111111-1111-4111-8111-111111111111'
const USER_ID = '22222222-2222-4222-8222-222222222222'
const ATTENDANCE_ID = '33333333-3333-4333-8333-333333333333'

const mockGetCurrentUserId = vi.fn()
const mockRevalidatePath = vi.fn()
const mockFrom = vi.fn()
const mockStorageFrom = vi.fn()

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}))

vi.mock('@/src/core/auth/session', () => ({
  getCurrentUserId: () => mockGetCurrentUserId(),
}))

vi.mock('@/src/core/lib/supabase/server', () => ({
  createClient: async () => ({
    from: mockFrom,
    storage: {
      from: mockStorageFrom,
    },
  }),
}))

function makePngFile(name = 'ticket.png', size = 16) {
  const bytes = new Uint8Array(size)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  return new File([bytes], name, { type: 'image/png' })
}

function makePdfFile(name = 'ticket.pdf') {
  const bytes = new TextEncoder().encode('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n')
  return new File([bytes], name, { type: 'application/pdf' })
}

describe('ticket-actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetCurrentUserId.mockResolvedValue(USER_ID)
  })

  describe('getTicketPass', () => {
    it('returns null when eventId is invalid or user is unauthenticated', async () => {
      expect(await getTicketPass('bad-id')).toBeNull()
      mockGetCurrentUserId.mockResolvedValueOnce(null)
      expect(await getTicketPass(VALID_EVENT_ID)).toBeNull()
    })

    it('returns ticket pass with a short-lived signed URL (never public URL)', async () => {
      const maybeSingle = vi.fn().mockResolvedValue({
        data: {
          id: 't1',
          attendance_id: ATTENDANCE_ID,
          event_id: VALID_EVENT_ID,
          storage_path: `${USER_ID}/${VALID_EVENT_ID}/abc.png`,
          mime_type: 'image/png',
          qr_payload: 'RITUAL-1234',
          seat_details: 'Gate B · Row 4',
          ticketing_provider: 'AllAccess',
          updated_at: '2026-12-19T00:00:00Z',
        },
        error: null,
      })
      mockFrom.mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({ maybeSingle }),
          }),
        }),
      })
      const createSignedUrl = vi.fn().mockResolvedValue({
        data: { signedUrl: 'https://signed.example.com/ticket.png?token=xyz' },
        error: null,
      })
      const getPublicUrl = vi.fn()
      mockStorageFrom.mockReturnValue({ createSignedUrl, getPublicUrl })

      const result = await getTicketPass(VALID_EVENT_ID)
      expect(mockStorageFrom).toHaveBeenCalledWith('tickets')
      expect(createSignedUrl).toHaveBeenCalledWith(`${USER_ID}/${VALID_EVENT_ID}/abc.png`, 300)
      expect(getPublicUrl).not.toHaveBeenCalled()
      expect(result?.signedUrl).toBe('https://signed.example.com/ticket.png?token=xyz')
      expect(result?.qrPayload).toBe('RITUAL-1234')
      expect(result?.seatDetails).toBe('Gate B · Row 4')
    })
  })

  describe('uploadTicketPass', () => {
    it('rejects unauthenticated users and invalid event IDs', async () => {
      const formData = new FormData()
      formData.append('file', makePngFile())
      expect(await uploadTicketPass('not-a-uuid', formData)).toEqual({
        error: 'Evento inválido.',
      })
      mockGetCurrentUserId.mockResolvedValueOnce(null)
      expect(await uploadTicketPass(VALID_EVENT_ID, formData)).toEqual({
        error: 'Usuario no autenticado',
      })
    })

    it('rejects when attendance does not have has_ticket = true', async () => {
      const single = vi.fn().mockResolvedValue({
        data: { id: ATTENDANCE_ID, status: 'going', has_ticket: false },
        error: null,
      })
      mockFrom.mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({ single }),
          }),
        }),
      })
      const formData = new FormData()
      formData.append('file', makePngFile())
      const result = await uploadTicketPass(VALID_EVENT_ID, formData)
      expect(result.error).toBeTruthy()
    })

    it('uploads PNG or PDF to private tickets bucket and upserts attendance_tickets', async () => {
      const attendanceSingle = vi.fn().mockResolvedValue({
        data: { id: ATTENDANCE_ID, status: 'going', has_ticket: true },
        error: null,
      })
      const existingTicketMaybeSingle = vi.fn().mockResolvedValue({
        data: null,
        error: null,
      })
      const upsert = vi.fn().mockResolvedValue({ error: null })

      mockFrom.mockImplementation((table: string) => {
        if (table === 'attendance') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({ single: attendanceSingle }),
              }),
            }),
          }
        }
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({ maybeSingle: existingTicketMaybeSingle }),
            }),
          }),
          upsert,
        }
      })

      const upload = vi.fn().mockResolvedValue({ error: null })
      const createSignedUrl = vi.fn().mockResolvedValue({
        data: { signedUrl: 'https://signed.example.com/ticket.pdf?token=abc' },
        error: null,
      })
      mockStorageFrom.mockReturnValue({ upload, createSignedUrl })

      const formData = new FormData()
      formData.append('file', makePdfFile())
      formData.append('seatDetails', 'Puerta 3 · Fila 12')

      const result = await uploadTicketPass(VALID_EVENT_ID, formData)
      expect(result.error).toBeUndefined()
      expect(mockStorageFrom).toHaveBeenCalledWith('tickets')
      expect(upload).toHaveBeenCalledTimes(1)
      const [uploadedPath] = upload.mock.calls[0]
      expect(uploadedPath).toMatch(new RegExp(`^${USER_ID}/${VALID_EVENT_ID}/.+\\.pdf$`))
      expect(upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          attendance_id: ATTENDANCE_ID,
          user_id: USER_ID,
          event_id: VALID_EVENT_ID,
          mime_type: 'application/pdf',
          seat_details: 'Puerta 3 · Fila 12',
        }),
        { onConflict: 'attendance_id' }
      )
      expect(result.ticket?.signedUrl).toBe('https://signed.example.com/ticket.pdf?token=abc')
    })

    it('rejects unsupported file types or spoofed magic bytes', async () => {
      const formData = new FormData()
      formData.append('file', new File(['not-a-png'], 'fake.png', { type: 'image/png' }))
      const result = await uploadTicketPass(VALID_EVENT_ID, formData)
      expect(result.error).toBeTruthy()
    })
  })

  describe('saveTicketDetails', () => {
    it('saves qrPayload and seatDetails for an attendance with has_ticket', async () => {
      const attendanceSingle = vi.fn().mockResolvedValue({
        data: { id: ATTENDANCE_ID, status: 'going', has_ticket: true },
        error: null,
      })
      const upsert = vi.fn().mockResolvedValue({ error: null })
      mockFrom.mockImplementation((table: string) => {
        if (table === 'attendance') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({ single: attendanceSingle }),
              }),
            }),
          }
        }
        return { upsert }
      })

      const result = await saveTicketDetails(VALID_EVENT_ID, {
        qrPayload: 'QR-9999',
        seatDetails: 'Campo VIP',
      })
      expect(result).toEqual({})
      expect(upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          attendance_id: ATTENDANCE_ID,
          user_id: USER_ID,
          event_id: VALID_EVENT_ID,
          qr_payload: 'QR-9999',
          seat_details: 'Campo VIP',
        }),
        { onConflict: 'attendance_id' }
      )
    })
  })

  describe('removeTicketPass', () => {
    it('removes storage object and deletes attendance_tickets row', async () => {
      const maybeSingle = vi.fn().mockResolvedValue({
        data: { id: 't1', storage_path: `${USER_ID}/${VALID_EVENT_ID}/old.png` },
        error: null,
      })
      const eqUser = vi.fn().mockResolvedValue({ error: null })
      const del = vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({ eq: eqUser }),
      })
      mockFrom.mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({ maybeSingle }),
          }),
        }),
        delete: del,
      })
      const remove = vi.fn().mockResolvedValue({ error: null })
      mockStorageFrom.mockReturnValue({ remove })

      const result = await removeTicketPass(VALID_EVENT_ID)
      expect(result).toEqual({})
      expect(remove).toHaveBeenCalledWith([`${USER_ID}/${VALID_EVENT_ID}/old.png`])
      expect(del).toHaveBeenCalled()
    })
  })
})
