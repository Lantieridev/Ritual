// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PhotoCredit } from './PhotoCredit'

describe('PhotoCredit', () => {
  it('renders nothing when credit is null', () => {
    const { container } = render(<PhotoCredit credit={null} />)
    expect(container.firstChild).toBeNull()
  })

  it('renders author, licence, and links when present', () => {
    render(
      <PhotoCredit
        credit={{
          label: 'Edgardo Andrés Kevorkian',
          href: 'https://commons.wikimedia.org/wiki/File:Indio_Solari_2011.jpg',
          license: 'CC BY-SA 2.0',
        }}
      />
    )

    const authorLink = screen.getByRole('link', { name: 'Edgardo Andrés Kevorkian' })
    expect(authorLink).toHaveAttribute('href', 'https://commons.wikimedia.org/wiki/File:Indio_Solari_2011.jpg')

    const licenseLink = screen.getByRole('link', { name: 'CC BY-SA 2.0' })
    expect(licenseLink).toHaveAttribute('href', 'https://creativecommons.org/licenses/by-sa/2.0/')
  })
})
