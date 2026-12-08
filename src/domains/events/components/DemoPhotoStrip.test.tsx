// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { DemoPhotoStrip } from './DemoPhotoStrip'

describe('DemoPhotoStrip', () => {
  it('renders one image per photo so the count in the heading is true', () => {
    render(
      <DemoPhotoStrip
        photos={[
          { id: 'p1', url: '/demo/demo-photo-1.svg', caption: 'Foto de muestra' },
          { id: 'p2', url: '/demo/demo-photo-2.svg', caption: null },
        ]}
      />
    )

    expect(screen.getAllByRole('img')).toHaveLength(2)
  })

  it('renders nothing without photos', () => {
    const { container } = render(<DemoPhotoStrip photos={[]} />)
    expect(container).toBeEmptyDOMElement()
  })
})
