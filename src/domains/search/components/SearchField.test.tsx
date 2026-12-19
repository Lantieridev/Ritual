// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SearchField } from './SearchField'

describe('SearchField', () => {
  it('renders an accessible search input with visible focus-within ring', () => {
    const { container } = render(<SearchField defaultValue="soda" filter="todo" />)

    const input = screen.getByLabelText('Buscar')
    expect(input).toHaveAttribute('type', 'search')
    expect(input).toHaveValue('soda')

    const wrapper = container.querySelector('.focus-within\\:ring-2')
    expect(wrapper).not.toBeNull()
  })
})
