// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const startTotpEnrollment = vi.fn()
const confirmTotpEnrollment = vi.fn()
const disableTotp = vi.fn()
const refresh = vi.fn()

vi.mock('@/src/core/auth/mfa-actions', () => ({
  startTotpEnrollment: (...args: unknown[]) => startTotpEnrollment(...args),
  confirmTotpEnrollment: (...args: unknown[]) => confirmTotpEnrollment(...args),
  disableTotp: (...args: unknown[]) => disableTotp(...args),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))

import { TwoFactorSection } from '@/src/domains/auth/components/TwoFactorSection'

const enrollment = { factorId: 'f1', qrCode: 'data:image/svg+xml;utf-8,<svg/>', secret: 'JBSWY3DPEHPK3PXP' }

beforeEach(() => vi.clearAllMocks())

describe('TwoFactorSection — activar', () => {
  it('shows the disabled status and the activate button', () => {
    render(<TwoFactorSection enabled={false} />)
    expect(screen.getByRole('heading', { name: 'Verificación en dos pasos' })).toBeInTheDocument()
    expect(screen.getByText('desactivada')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Activar' })).toBeInTheDocument()
  })

  it('shows the QR and the secret, then activates with the first code', async () => {
    startTotpEnrollment.mockResolvedValue(enrollment)
    confirmTotpEnrollment.mockResolvedValue({ success: 'ok' })
    const user = userEvent.setup()
    render(<TwoFactorSection enabled={false} />)

    await user.click(screen.getByRole('button', { name: 'Activar' }))

    expect(await screen.findByAltText(/Código QR/)).toHaveAttribute('src', enrollment.qrCode)
    expect(screen.getByTestId('mfa-secret')).toHaveTextContent(enrollment.secret)

    await user.type(screen.getByLabelText('Código de 6 dígitos'), '123456')
    await user.click(screen.getByRole('button', { name: 'Activar' }))

    await waitFor(() => expect(confirmTotpEnrollment).toHaveBeenCalledWith('f1', '123456'))
    await waitFor(() => expect(refresh).toHaveBeenCalled())
    expect(screen.queryByAltText(/Código QR/)).not.toBeInTheDocument()
  })

  it('keeps the enrollment open and shows the error for a wrong code', async () => {
    startTotpEnrollment.mockResolvedValue(enrollment)
    confirmTotpEnrollment.mockResolvedValue({ error: 'El código es incorrecto o venció. Probá con el código actual de tu app.' })
    const user = userEvent.setup()
    render(<TwoFactorSection enabled={false} />)

    await user.click(screen.getByRole('button', { name: 'Activar' }))
    await user.type(await screen.findByLabelText('Código de 6 dígitos'), '000000')
    await user.click(screen.getByRole('button', { name: 'Activar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('incorrecto')
    expect(refresh).not.toHaveBeenCalled()
    expect(screen.getByAltText(/Código QR/)).toBeInTheDocument()
  })

  it('shows the server rejection (for example the demo account) and no QR', async () => {
    startTotpEnrollment.mockResolvedValue({ error: 'La cuenta demo no puede activar la verificación en dos pasos.' })
    const user = userEvent.setup()
    render(<TwoFactorSection enabled={false} />)

    await user.click(screen.getByRole('button', { name: 'Activar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('demo')
    expect(screen.queryByAltText(/Código QR/)).not.toBeInTheDocument()
  })

  it('cancel returns to the idle state', async () => {
    startTotpEnrollment.mockResolvedValue(enrollment)
    const user = userEvent.setup()
    render(<TwoFactorSection enabled={false} />)

    await user.click(screen.getByRole('button', { name: 'Activar' }))
    await user.click(await screen.findByRole('button', { name: 'Cancelar' }))

    expect(screen.queryByAltText(/Código QR/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Activar' })).toBeInTheDocument()
  })
})

describe('TwoFactorSection — desactivar', () => {
  it('shows the enabled status and asks for a code before disabling', async () => {
    disableTotp.mockResolvedValue({ success: 'ok' })
    const user = userEvent.setup()
    render(<TwoFactorSection enabled />)

    expect(screen.getByText('activada')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Desactivar' }))
    await user.type(screen.getByLabelText(/código actual/), '123456')
    await user.click(screen.getByRole('button', { name: 'Desactivar' }))

    await waitFor(() => expect(disableTotp).toHaveBeenCalled())
    const formData = disableTotp.mock.calls[0][1] as FormData
    expect(formData.get('code')).toBe('123456')
    await waitFor(() => expect(refresh).toHaveBeenCalled())
  })

  it('shows the error and keeps the form for a wrong code', async () => {
    disableTotp.mockResolvedValue({ error: 'El código es incorrecto o venció. Probá con el código actual de tu app.' })
    const user = userEvent.setup()
    render(<TwoFactorSection enabled />)

    await user.click(screen.getByRole('button', { name: 'Desactivar' }))
    await user.type(screen.getByLabelText(/código actual/), '000000')
    await user.click(screen.getByRole('button', { name: 'Desactivar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('incorrecto')
    expect(refresh).not.toHaveBeenCalled()
  })
})
