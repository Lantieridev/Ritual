// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('next/navigation', () => ({ usePathname: () => '/' }))
vi.mock('@/src/core/auth/actions', () => ({ loginAsDemo: vi.fn() }))

import { DemoBar } from '@/src/core/components/layout/DemoBar'

describe('DemoBar demo login', () => {
  it('offers "Entrar como demo" only when the demo account is configured', () => {
    const { rerender } = render(<DemoBar />)
    expect(screen.queryByRole('button', { name: 'Entrar como demo' })).not.toBeInTheDocument()

    rerender(<DemoBar demoLogin />)
    expect(screen.getByRole('button', { name: 'Entrar como demo' })).toBeInTheDocument()
  })

  it('keeps the sign-up link either way', () => {
    render(<DemoBar demoLogin />)
    expect(screen.getByRole('link', { name: 'Crear mi cuenta' })).toHaveAttribute('href', '/signup')
  })

  it('stays on one compact row on narrow viewports and wraps only on desktop', () => {
    const { container } = render(<DemoBar demoLogin />)
    const bar = container.querySelector('[data-demo-bar]')
    expect(bar).toHaveClass('flex-nowrap')
    expect(bar).toHaveClass('md:flex-wrap')
  })
})
