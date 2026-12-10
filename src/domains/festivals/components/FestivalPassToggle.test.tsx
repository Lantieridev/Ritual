// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { FestivalPassToggle } from './FestivalPassToggle'

const setFestivalPassMock = vi.fn()

vi.mock('urql', async () => {
    const actual = await vi.importActual<typeof import('urql')>('urql')
    return {
        ...actual,
        useMutation: () => [{ fetching: false }, setFestivalPassMock],
    }
})

describe('FestivalPassToggle', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        setFestivalPassMock.mockResolvedValue({ data: { setFestivalPass: { success: true } } })
    })

    it('renders "Tengo abono" and calls setFestivalPass mutation on click', async () => {
        render(<FestivalPassToggle festivalId="f-1" initialHasPass={false} />)

        const btn = screen.getByRole('button', { name: 'Tengo abono' })
        expect(btn).toHaveAttribute('aria-pressed', 'false')

        fireEvent.click(btn)
        await waitFor(() => {
            expect(setFestivalPassMock).toHaveBeenCalledWith({
                festivalId: 'f-1',
                hasPass: true,
            })
        })
        expect(btn).toHaveAttribute('aria-pressed', 'true')
    })
})
