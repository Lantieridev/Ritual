// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { TicketWalletCard } from './TicketWalletCard'

const mockUploadTicketPass = vi.fn()
const mockSaveTicketDetails = vi.fn()
const mockRemoveTicketPass = vi.fn()

vi.mock('@/src/domains/events/ticket-actions', () => ({
  uploadTicketPass: (...args: unknown[]) => mockUploadTicketPass(...args),
  saveTicketDetails: (...args: unknown[]) => mockSaveTicketDetails(...args),
  removeTicketPass: (...args: unknown[]) => mockRemoveTicketPass(...args),
}))

describe('TicketWalletCard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('renders upload button when no ticket pass is stored yet', () => {
    render(
      <TicketWalletCard
        eventId="11111111-1111-4111-8111-111111111111"
        eventName="Radiohead"
        eventDate="2026-12-25"
        venueName="Estadio River"
        zone="Campo"
        initialTicket={null}
      />
    )
    expect(screen.getByLabelText(/subir entrada|upload ticket/i)).toBeInTheDocument()
  })

  it('opens bright full-screen door modal when ticket is present and closes on Escape', async () => {
    render(
      <TicketWalletCard
        eventId="11111111-1111-4111-8111-111111111111"
        eventName="Radiohead"
        eventDate="2026-12-25"
        venueName="Estadio River"
        zone="Campo"
        initialTicket={{
          id: 't1',
          eventId: '11111111-1111-4111-8111-111111111111',
          storagePath: 'u1/e1/qr.png',
          mimeType: 'image/png',
          signedUrl: 'https://signed.example.com/qr.png',
          qrPayload: 'QR-CODE-123',
          seatDetails: 'Puerta 4',
          ticketingProvider: null,
          updatedAt: '2026-12-19T00:00:00Z',
        }}
      />
    )

    const openBtn = screen.getByRole('button', { name: /abrir entrada en pantalla completa|show full-screen/i })
    fireEvent.click(openBtn)

    const dialog = await screen.findByRole('dialog')
    expect(dialog).toBeInTheDocument()
    expect(dialog).toHaveClass('bg-white')
    expect(screen.getByText('QR-CODE-123')).toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })
})
