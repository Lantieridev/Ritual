import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockCreateClient = vi.fn()

vi.mock('@/src/core/lib/supabase/server', () => ({
  createClient: () => mockCreateClient(),
}))

vi.mock('@/src/core/auth/session', () => ({
  getCurrentUserId: vi.fn(),
}))

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

import { getEventPhotos, uploadEventPhoto, deleteEventPhoto } from '@/src/domains/events/photo-actions'
import { getCurrentUserId } from '@/src/core/auth/session'

const VALID_EVENT_ID = '11111111-1111-1111-1111-111111111111'
const VALID_PHOTO_ID = '22222222-2222-2222-2222-222222222222'

function makeFile(name: string, size: number, type: string): File {
  const bytes = new Uint8Array(size)
  if (type === 'image/png' && size >= 8) {
    bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  } else if (type === 'image/jpeg' && size >= 3) {
    bytes.set([0xff, 0xd8, 0xff])
  }
  return new File([bytes], name, { type })
}

function makeStorageMock(uploadError: { message?: string; statusCode?: string } | null = null) {
  const uploadMock = vi.fn(() => Promise.resolve({ error: uploadError }))
  const getPublicUrlMock = vi.fn((path: string) => ({ data: { publicUrl: `https://cdn.test/${path}` } }))
  const removeMock = vi.fn(() => Promise.resolve({ error: null }))
  return {
    from: vi.fn(() => ({ upload: uploadMock, getPublicUrl: getPublicUrlMock, remove: removeMock })),
    uploadMock,
    removeMock,
  }
}

function makeQueryBuilder(result: { data: unknown; error: unknown }) {
  const builder: Record<string, unknown> = {}
  const chain = () => builder
  builder.select = vi.fn(chain)
  builder.eq = vi.fn(chain)
  builder.order = vi.fn(chain)
  builder.insert = vi.fn(chain)
  builder.delete = vi.fn(chain)
  builder.maybeSingle = vi.fn(() => Promise.resolve(result))
  builder.single = vi.fn(() => Promise.resolve(result))
  builder.then = (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve(result).then(onFulfilled, onRejected)
  return builder
}

describe('getEventPhotos', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('rejects an invalid event id without touching the client', async () => {
    const result = await getEventPhotos('not-a-uuid')

    expect(result).toEqual([])
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it('returns photos with resolved public URLs', async () => {
    const dbBuilder = makeQueryBuilder({
      data: [{ id: 'p1', event_id: VALID_EVENT_ID, storage_path: 'a/b.jpg', caption: null, created_at: 't' }],
      error: null,
    })
    const storage = makeStorageMock()
    mockCreateClient.mockReturnValue(Promise.resolve({ from: vi.fn(() => dbBuilder), storage }))

    const result = await getEventPhotos(VALID_EVENT_ID)

    expect(result[0].url).toBe('https://cdn.test/a/b.jpg')
  })

  it('returns an empty list when the query errors out', async () => {
    const dbBuilder = makeQueryBuilder({ data: null, error: { message: 'boom' } })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: vi.fn(() => dbBuilder), storage: makeStorageMock() }))

    const result = await getEventPhotos(VALID_EVENT_ID)

    expect(result).toEqual([])
  })
})

function makeUploadClient(dbBuilder: Record<string, unknown>, storage: ReturnType<typeof makeStorageMock>, attends = true) {
  const attendanceBuilder = makeQueryBuilder({ data: attends ? { id: 'a1' } : null, error: null })
  return { from: vi.fn((table: string) => (table === 'attendance' ? attendanceBuilder : dbBuilder)), storage, attendanceBuilder }
}

describe('uploadEventPhoto', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCurrentUserId).mockResolvedValue('user-1')
  })

  function makeFormData(overrides: Partial<{ eventId: string; file: File | null; caption: string }> = {}) {
    const fd = new FormData()
    fd.set('eventId', overrides.eventId ?? VALID_EVENT_ID)
    if (overrides.file !== null) {
      fd.set('file', overrides.file ?? makeFile('photo.jpg', 1024, 'image/jpeg'))
    }
    if (overrides.caption !== undefined) fd.set('caption', overrides.caption)
    return fd
  }

  it('rejects an invalid event id', async () => {
    const result = await uploadEventPhoto(makeFormData({ eventId: 'not-a-uuid' }))
    expect(result.error).toBeTruthy()
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it('requires a logged-in user', async () => {
    vi.mocked(getCurrentUserId).mockResolvedValue(null)
    const result = await uploadEventPhoto(makeFormData())
    expect(result.error).toBeTruthy()
  })

  it('rejects a missing file', async () => {
    const result = await uploadEventPhoto(makeFormData({ file: null }))
    expect(result.error).toBe('Seleccioná una imagen.')
  })

  it('rejects a file over 5MB', async () => {
    const result = await uploadEventPhoto(
      makeFormData({ file: makeFile('big.jpg', 6 * 1024 * 1024, 'image/jpeg') })
    )
    expect(result.error).toBe('La imagen no puede superar 5MB.')
  })

  it('rejects an unsupported mime type', async () => {
    const result = await uploadEventPhoto(makeFormData({ file: makeFile('a.svg', 100, 'image/svg+xml') }))
    expect(result.error).toContain('Formato no soportado')
  })

  it('uploads, inserts the DB row, and returns the photo with its public URL', async () => {
    const dbBuilder = makeQueryBuilder({
      data: { id: 'p1', event_id: VALID_EVENT_ID, storage_path: `${VALID_EVENT_ID}/1.jpg`, caption: 'Linda', created_at: 't' },
      error: null,
    })
    const storage = makeStorageMock()
    mockCreateClient.mockReturnValue(Promise.resolve(makeUploadClient(dbBuilder, storage)))

    const result = await uploadEventPhoto(makeFormData({ caption: '  Linda  ' }))

    expect(storage.uploadMock).toHaveBeenCalledTimes(1)
    expect(dbBuilder.insert).toHaveBeenCalledWith(
      expect.objectContaining({ event_id: VALID_EVENT_ID, caption: 'Linda' })
    )
    expect(result.photo?.url).toContain('https://cdn.test/')
  })

  it('rejects a user who did not attend the show, before touching storage', async () => {
    const storage = makeStorageMock()
    mockCreateClient.mockReturnValue(
      Promise.resolve(makeUploadClient(makeQueryBuilder({ data: null, error: null }), storage, false))
    )

    const result = await uploadEventPhoto(makeFormData())

    expect(result.error).toBe('Solo quienes fueron a este show pueden subir fotos.')
    expect(storage.from).not.toHaveBeenCalled()
    expect(storage.uploadMock).not.toHaveBeenCalled()
  })

  it('only counts attendance marked as went', async () => {
    const client = makeUploadClient(makeQueryBuilder({ data: { id: 'p1' }, error: null }), makeStorageMock())
    mockCreateClient.mockReturnValue(Promise.resolve(client))

    await uploadEventPhoto(makeFormData())

    expect(client.attendanceBuilder.eq).toHaveBeenCalledWith('status', 'went')
  })

  it('names the stored object after the validated MIME type, not the client file name', async () => {
    const storage = makeStorageMock()
    mockCreateClient.mockReturnValue(Promise.resolve(makeUploadClient(makeQueryBuilder({ data: { id: 'p1' }, error: null }), storage)))

    await uploadEventPhoto(makeFormData({ file: makeFile('page.html', 100, 'image/png') }))

    expect(storage.uploadMock).toHaveBeenCalledWith(expect.stringMatching(new RegExp(`^${VALID_EVENT_ID}/\\d+\\.png$`)), expect.anything(), expect.anything())
  })

  it('gives an actionable error when the storage bucket does not exist', async () => {
    const storage = makeStorageMock({ message: 'Bucket not found', statusCode: '404' })
    mockCreateClient.mockReturnValue(Promise.resolve(makeUploadClient(makeQueryBuilder({ data: null, error: null }), storage)))

    const result = await uploadEventPhoto(makeFormData())

    expect(result.error).toContain('bucket de fotos no existe')
  })

  it('cleans up the uploaded file when the DB insert fails', async () => {
    const dbBuilder = makeQueryBuilder({ data: null, error: { message: 'boom' } })
    const storage = makeStorageMock()
    mockCreateClient.mockReturnValue(Promise.resolve(makeUploadClient(dbBuilder, storage)))

    const result = await uploadEventPhoto(makeFormData())

    expect(storage.removeMock).toHaveBeenCalledTimes(1)
    expect(result.error).toBeTruthy()
  })
})

describe('deleteEventPhoto', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCurrentUserId).mockResolvedValue('user-1')
  })

  it('rejects an invalid photo or event id', async () => {
    const badPhoto = await deleteEventPhoto('not-a-uuid', VALID_EVENT_ID)
    expect(badPhoto.error).toBeTruthy()

    const badEvent = await deleteEventPhoto(VALID_PHOTO_ID, 'not-a-uuid')
    expect(badEvent.error).toBeTruthy()

    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it('requires a logged-in user', async () => {
    vi.mocked(getCurrentUserId).mockResolvedValue(null)
    const result = await deleteEventPhoto(VALID_PHOTO_ID, VALID_EVENT_ID)
    expect(result.error).toBeTruthy()
  })

  it('removes the storage object then the DB row', async () => {
    const dbBuilder = makeQueryBuilder({ data: { storage_path: 'a/b.jpg', user_id: 'user-1' }, error: null })
    const storage = makeStorageMock()
    mockCreateClient.mockReturnValue(Promise.resolve({ from: vi.fn(() => dbBuilder), storage }))

    const result = await deleteEventPhoto(VALID_PHOTO_ID, VALID_EVENT_ID)

    expect(storage.removeMock).toHaveBeenCalledWith(['a/b.jpg'])
    expect(dbBuilder.delete).toHaveBeenCalled()
    expect(result).toEqual({})
  })

  it('returns an error when the photo belongs to a different user', async () => {
    const dbBuilder = makeQueryBuilder({ data: { storage_path: 'a/b.jpg', user_id: 'someone-else' }, error: null })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: vi.fn(() => dbBuilder), storage: makeStorageMock() }))

    const result = await deleteEventPhoto(VALID_PHOTO_ID, VALID_EVENT_ID)

    expect(result.error).toBeTruthy()
  })

  it('returns an error when the photo is not found or not owned by the user', async () => {
    const dbBuilder = makeQueryBuilder({ data: null, error: { code: 'PGRST116' } })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: vi.fn(() => dbBuilder), storage: makeStorageMock() }))

    const result = await deleteEventPhoto(VALID_PHOTO_ID, VALID_EVENT_ID)

    expect(result.error).toBeTruthy()
  })

  it('allows a moderator to delete another user photo', async () => {
    const photoBuilder = makeQueryBuilder({ data: { storage_path: 'a/b.jpg', user_id: 'someone-else' }, error: null })
    const profileBuilder = makeQueryBuilder({ data: { role: 'moderador' }, error: null })
    const storage = makeStorageMock()
    const fromMock = vi.fn((table: string) => (table === 'profiles' ? profileBuilder : photoBuilder))
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock, storage }))

    const result = await deleteEventPhoto(VALID_PHOTO_ID, VALID_EVENT_ID)

    expect(storage.removeMock).toHaveBeenCalledWith(['a/b.jpg'])
    expect(photoBuilder.delete).toHaveBeenCalled()
    expect(result).toEqual({})
  })
})
