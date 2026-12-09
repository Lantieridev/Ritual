// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { AchievementsSection } from './AchievementsSection'
import type { Achievement } from '../achievements'

const sampleAchievements: Achievement[] = [
    {
        id: 'primer-talon',
        label: 'Primer talón',
        description: 'Marcá tu primer show como "Fui"',
        unlocked: true,
        current: 12,
        target: 1,
        detail: '12 shows',
    },
    {
        id: 'veinticinco-rituales',
        label: 'Veinticinco rituales',
        description: '25 shows en tu archivo',
        unlocked: false,
        current: 12,
        target: 25,
        detail: '12 / 25',
    },
    {
        id: 'explorador',
        label: 'Explorador',
        description: '5 sedes distintas',
        unlocked: false,
        current: 1,
        target: 5,
        detail: '1 / 5',
    },
]

describe('AchievementsSection', () => {
    it('muestra el resumen "1 de 3 emitidos" y los estados Emitido / Por emitir', () => {
        render(<AchievementsSection achievements={sampleAchievements} />)

        expect(screen.getByText('1 de 3 emitidos')).toBeInTheDocument()
        expect(screen.getByText('Emitido')).toBeInTheDocument()
        expect(screen.getAllByText('Por emitir')).toHaveLength(3)
    })

    it('filtra entre Todos, Emitidos y Por emitir de forma accesible', () => {
        render(<AchievementsSection achievements={sampleAchievements} />)

        const emitidosBtn = screen.getByRole('button', { name: 'Emitidos' })
        fireEvent.click(emitidosBtn)
        expect(emitidosBtn).toHaveAttribute('aria-pressed', 'true')
        expect(screen.getByText('Primer talón')).toBeInTheDocument()
        expect(screen.queryByText('Explorador')).not.toBeInTheDocument()

        const porEmitirBtn = screen.getByRole('button', { name: 'Por emitir' })
        fireEvent.click(porEmitirBtn)
        expect(porEmitirBtn).toHaveAttribute('aria-pressed', 'true')
        expect(screen.queryByText('Primer talón')).not.toBeInTheDocument()
        expect(screen.getByText('Explorador')).toBeInTheDocument()
    })

    it('expande el detalle del talón al tocarlo', () => {
        render(<AchievementsSection achievements={sampleAchievements} />)

        expect(screen.queryByText('5 sedes distintas')).not.toBeInTheDocument()
        const exploradorBtn = screen.getByRole('button', { name: /Explorador/i })
        expect(exploradorBtn).toHaveAttribute('aria-expanded', 'false')

        fireEvent.click(exploradorBtn)
        expect(exploradorBtn).toHaveAttribute('aria-expanded', 'true')
        expect(screen.getByText('5 sedes distintas')).toBeInTheDocument()
    })

    it('destaca el próximo talón más cercano y expone progressbars accesibles', () => {
        render(<AchievementsSection achievements={sampleAchievements} />)

        expect(screen.getByText('Próximo talón')).toBeInTheDocument()
        expect(screen.getByRole('progressbar', { name: 'Progreso hacia Veinticinco rituales' })).toHaveAttribute(
            'aria-valuenow',
            '12'
        )
        expect(screen.getByRole('progressbar', { name: 'Progreso de Explorador' })).toHaveAttribute(
            'aria-valuemax',
            '5'
        )
    })

    it('muestra Talonario completo cuando todos los logros están desbloqueados', () => {
        const allUnlocked = sampleAchievements.map((a) => ({ ...a, unlocked: true }))
        render(<AchievementsSection achievements={allUnlocked} />)

        expect(screen.getByText(/Talonario completo — tenés los 3 talones emitidos/i)).toBeInTheDocument()
        expect(screen.queryByText('Próximo talón')).not.toBeInTheDocument()
    })
})
