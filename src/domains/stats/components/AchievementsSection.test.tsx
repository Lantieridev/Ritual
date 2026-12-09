// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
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
    it('muestra el conteo de logros desbloqueados y los estados Emitido / Por emitir', () => {
        render(<AchievementsSection achievements={sampleAchievements} />)

        expect(screen.getByRole('heading', { name: /Logros/i })).toHaveTextContent('1/3')
        expect(screen.getByText('Emitido')).toBeInTheDocument()
        expect(screen.getAllByText('Por emitir')).toHaveLength(2)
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
