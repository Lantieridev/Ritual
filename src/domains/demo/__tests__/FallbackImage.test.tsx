// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { ImgHTMLAttributes } from 'react'

vi.mock('next/image', () => ({
    default: ({
        src,
        alt,
        unoptimized,
        priority,
        fetchPriority,
        loader: _loader,
        fill: _fill,
        sizes: _sizes,
        ...rest
    }: ImgHTMLAttributes<HTMLImageElement> & {
        unoptimized?: boolean
        priority?: boolean
        fetchPriority?: string
        loader?: unknown
        fill?: boolean
        sizes?: string
    }) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
            src={typeof src === 'string' ? src : ''}
            alt={alt ?? ''}
            data-unoptimized={String(Boolean(unoptimized))}
            data-priority={String(Boolean(priority))}
            fetchPriority={fetchPriority}
            {...rest}
        />
    ),
}))

import { FallbackImage, PhotoBackdrop } from '../FallbackImage'

describe('FallbackImage & PhotoBackdrop', () => {
    it('routes thumb.wikimedia.org sample images through Next.js image optimization', () => {
        render(
            <FallbackImage
                src="https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Sample.jpg/960px-Sample.jpg"
                alt="Sample artist"
                width={400}
                height={300}
            />
        )

        const img = screen.getByRole('img', { name: 'Sample artist' })
        expect(img.getAttribute('data-unoptimized')).toBe('false')
    })

    it('keeps catalog photos (Spotify/Deezer) unoptimized', () => {
        render(
            <FallbackImage
                src="https://i.scdn.co/image/ab67616d0000b2731234"
                alt="Catalog artist"
                width={400}
                height={300}
            />
        )

        const img = screen.getByRole('img', { name: 'Catalog artist' })
        expect(img.getAttribute('data-unoptimized')).toBe('true')
    })

    it('sets priority and fetchPriority="high" on PhotoBackdrop when priority is true', () => {
        const { container } = render(
            <PhotoBackdrop
                image="https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Hero.jpg/960px-Hero.jpg"
                priority
            />
        )

        const img = container.querySelector('img')
        expect(img).not.toBeNull()
        expect(img?.getAttribute('data-unoptimized')).toBe('false')
        expect(img?.getAttribute('data-priority')).toBe('true')
        expect(img?.getAttribute('fetchpriority') ?? img?.getAttribute('fetchPriority')).toBe('high')
    })
})
