// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LoginForm } from './LoginForm'
import { ForgotPasswordForm } from './ForgotPasswordForm'
import { ResetPasswordForm } from './ResetPasswordForm'

const loginMock = vi.fn()
const requestPasswordResetMock = vi.fn()
const updatePasswordMock = vi.fn()

vi.mock('@/src/core/auth/actions', () => ({
  login: (...args: unknown[]) => loginMock(...args),
  requestPasswordReset: (...args: unknown[]) => requestPasswordResetMock(...args),
  updatePassword: (...args: unknown[]) => updatePasswordMock(...args),
}))

describe('Auth forms', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('LoginForm', () => {
    it('submits credentials and displays error returned by login action', async () => {
      loginMock.mockResolvedValue({ error: 'Email o contraseña inválidos' })
      render(<LoginForm />)

      await userEvent.type(screen.getByLabelText(/Email/i), 'user@example.com')
      await userEvent.type(screen.getByLabelText(/Contraseña/i), 'secret123')
      await userEvent.click(screen.getByRole('button', { name: 'Cortar y entrar' }))

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('Email o contraseña inválidos')
      })
      expect(loginMock).toHaveBeenCalledTimes(1)
    })

    it('submits the next path along with the credentials', async () => {
      loginMock.mockResolvedValue({ error: 'x' })
      render(<LoginForm next="/profile" />)

      await userEvent.type(screen.getByLabelText(/Email/i), 'user@example.com')
      await userEvent.type(screen.getByLabelText(/Contraseña/i), 'secret123')
      await userEvent.click(screen.getByRole('button', { name: 'Cortar y entrar' }))

      await waitFor(() => expect(loginMock).toHaveBeenCalledTimes(1))
      const formData = loginMock.mock.calls[0][1] as FormData
      expect(formData.get('next')).toBe('/profile')
    })

    it('renders links to forgot-password and signup', () => {
      render(<LoginForm />)
      expect(screen.getByRole('link', { name: /¿Olvidaste tu contraseña\?/i })).toHaveAttribute('href', '/forgot-password')
      expect(screen.getByRole('link', { name: /Emitilo acá/i })).toHaveAttribute('href', '/signup')
    })
  })

  describe('ForgotPasswordForm', () => {
    it('shows error alert when requestPasswordReset fails', async () => {
      requestPasswordResetMock.mockResolvedValue({ error: 'Email inválido' })
      render(<ForgotPasswordForm />)

      await userEvent.type(screen.getByLabelText(/Email/i), 'bad@example.com')
      await userEvent.click(screen.getByRole('button', { name: 'Enviar instrucciones' }))

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('Email inválido')
      })
    })

    it('shows confirmation state when requestPasswordReset succeeds', async () => {
      requestPasswordResetMock.mockResolvedValue({ success: 'Revisá tu casilla.' })
      render(<ForgotPasswordForm />)

      await userEvent.type(screen.getByLabelText(/Email/i), 'user@example.com')
      await userEvent.click(screen.getByRole('button', { name: 'Enviar instrucciones' }))

      await waitFor(() => {
        expect(screen.getByText('Solicitud enviada')).toBeInTheDocument()
        expect(screen.getByText('Revisá tu casilla.')).toBeInTheDocument()
      })
      expect(screen.getByRole('link', { name: 'Volver a Ingresar' })).toHaveAttribute('href', '/login')
    })
  })

  describe('ResetPasswordForm', () => {
    it('shows error alert when updatePassword fails', async () => {
      updatePasswordMock.mockResolvedValue({ error: 'Las contraseñas no coinciden' })
      render(<ResetPasswordForm />)

      await userEvent.type(screen.getByLabelText(/Nueva contraseña/i), 'secret123')
      await userEvent.type(screen.getByLabelText(/Confirmar contraseña/i), 'other123')
      await userEvent.click(screen.getByRole('button', { name: 'Guardar nueva contraseña' }))

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('Las contraseñas no coinciden')
      })
    })

    it('shows confirmation state when updatePassword succeeds', async () => {
      updatePasswordMock.mockResolvedValue({ success: 'Contraseña actualizada con éxito.' })
      render(<ResetPasswordForm />)

      await userEvent.type(screen.getByLabelText(/Nueva contraseña/i), 'secret123')
      await userEvent.type(screen.getByLabelText(/Confirmar contraseña/i), 'secret123')
      await userEvent.click(screen.getByRole('button', { name: 'Guardar nueva contraseña' }))

      await waitFor(() => {
        expect(screen.getByText('Contraseña actualizada')).toBeInTheDocument()
        expect(screen.getByText('Contraseña actualizada con éxito.')).toBeInTheDocument()
      })
      expect(screen.getByRole('link', { name: 'Ir a Ingresar' })).toHaveAttribute('href', '/login')
    })
  })
})
