// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ErrorBoundary from '@/app/error'

vi.mock('@sentry/nextjs', () => ({
  captureException: vi.fn(),
}))

describe('Error', () => {
  it('does not render raw error.message, calls reset on retry, and has no nested button in link', () => {
    const reset = vi.fn()
    const error = Object.assign(new Error('DB connection string leaked: postgres://secret'), {
      digest: 'abc123',
    })

    const { container } = render(<ErrorBoundary error={error} reset={reset} />)

    expect(screen.queryByText(/DB connection string leaked/)).toBeNull()
    expect(screen.getByText(/abc123/)).toBeTruthy()

    const retryButton = screen.getByRole('button', { name: /reintentar/i })
    fireEvent.click(retryButton)
    expect(reset).toHaveBeenCalledTimes(1)

    const homeLink = screen.getByRole('link', { name: /volver al inicio/i })
    expect(homeLink.querySelector('button')).toBeNull()
    expect(container.querySelector('a button')).toBeNull()
  })

  it('omits reference code when error.digest is not present', () => {
    const reset = vi.fn()
    const error = new Error('Internal failure')

    render(<ErrorBoundary error={error} reset={reset} />)

    expect(screen.queryByText(/código de referencia/i)).toBeNull()
  })
})
