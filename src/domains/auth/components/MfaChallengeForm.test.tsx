// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const verifyLoginCode = vi.fn()

vi.mock('@/src/core/auth/mfa-actions', () => ({
  verifyLoginCode: (...args: unknown[]) => verifyLoginCode(...args),
}))
vi.mock('@/src/core/auth/actions', () => ({ signout: vi.fn() }))

import { MfaChallengeForm } from '@/src/domains/auth/components/MfaChallengeForm'

beforeEach(() => vi.clearAllMocks())

describe('MfaChallengeForm', () => {
  it('submits the code together with the next target', async () => {
    verifyLoginCode.mockResolvedValue(null)
    const user = userEvent.setup()
    render(<MfaChallengeForm next="/agenda" />)

    await user.type(screen.getByLabelText('Código de 6 dígitos'), '123456')
    await user.click(screen.getByRole('button', { name: 'Verificar' }))

    await waitFor(() => expect(verifyLoginCode).toHaveBeenCalled())
    const formData = verifyLoginCode.mock.calls[0][1] as FormData
    expect(formData.get('code')).toBe('123456')
    expect(formData.get('next')).toBe('/agenda')
  })

  it('shows the error returned for a wrong code', async () => {
    verifyLoginCode.mockResolvedValue({ error: 'El código es incorrecto o venció. Probá con el código actual de tu app.' })
    const user = userEvent.setup()
    render(<MfaChallengeForm next="/" />)

    await user.type(screen.getByLabelText('Código de 6 dígitos'), '000000')
    await user.click(screen.getByRole('button', { name: 'Verificar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('incorrecto')
  })

  it('offers a way out', () => {
    render(<MfaChallengeForm next="/" />)
    expect(screen.getByRole('button', { name: 'Cancelar y salir' })).toBeInTheDocument()
  })
})
