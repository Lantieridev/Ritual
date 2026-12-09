import { getNextAchievement, type Achievement } from '../achievements'

interface AchievementsSectionProps {
    achievements: Achievement[]
    sectionClassName?: string
    headingClassName?: string
}

function progressPercent(current: number, target: number): number {
    if (target <= 0) return 0
    return Math.min(100, Math.max(0, Math.round((current / target) * 100)))
}

export function AchievementsSection({
    achievements,
    sectionClassName = 'py-10 md:py-12 border-b border-ritual-border',
    headingClassName = 'font-display text-[28px] md:text-[32px] leading-none text-ritual-bone',
}: AchievementsSectionProps) {
    const unlockedCount = achievements.filter((a) => a.unlocked).length
    const next = getNextAchievement(achievements)
    const allUnlocked = achievements.length > 0 && unlockedCount === achievements.length

    return (
        <section className={sectionClassName} aria-labelledby="logros-heading">
            <div className="flex items-baseline justify-between gap-4 flex-wrap mb-5">
                <h2 id="logros-heading" className={headingClassName}>
                    Logros{' '}
                    <span className="font-label text-sm tracking-[0.1em] text-ritual-gray-text tabular-nums">
                        {unlockedCount}/{achievements.length}
                    </span>
                </h2>
                <p className="font-label text-[11px] tracking-[0.14em] uppercase text-ritual-gray-text">
                    {allUnlocked ? 'Talonario completo' : 'Talones de tu archivo'}
                </p>
            </div>

            {next && (
                <div className="mb-5 border border-ritual-border-2 bg-ritual-panel px-4 py-3.5">
                    <div className="flex items-baseline justify-between gap-3 flex-wrap">
                        <div className="flex items-baseline gap-2.5 flex-wrap">
                            <span className="font-label text-[11px] tracking-[0.16em] uppercase text-ritual-red">
                                Próximo talón
                            </span>
                            <span className="font-display text-lg uppercase leading-none text-ritual-bone">
                                {next.label}
                            </span>
                            <span className="text-xs text-ritual-gray-light">
                                {next.description}
                            </span>
                        </div>
                        <span className="font-label text-xs tracking-[0.1em] text-ritual-bone tabular-nums">
                            {next.detail}
                        </span>
                    </div>
                    <div
                        className="mt-2.5 h-1.5 w-full bg-ritual-border overflow-hidden"
                        role="progressbar"
                        aria-label={`Progreso hacia ${next.label}`}
                        aria-valuenow={Math.min(next.current, next.target)}
                        aria-valuemin={0}
                        aria-valuemax={next.target}
                    >
                        <div
                            className="h-full bg-ritual-red transition-[width] duration-300 motion-reduce:transition-none"
                            style={{ width: `${progressPercent(next.current, next.target)}%` }}
                        />
                    </div>
                </div>
            )}

            {allUnlocked && (
                <div className="mb-5 border border-ritual-red bg-ritual-surface px-4 py-3">
                    <p className="font-label text-[11px] tracking-[0.16em] uppercase text-ritual-red">
                        Talonario completo — tenés los {achievements.length} talones emitidos.
                    </p>
                </div>
            )}

            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {achievements.map((a, index) => {
                    const serial = String(index + 1).padStart(2, '0')
                    const pct = progressPercent(a.current, a.target)

                    return (
                        <li
                            key={a.id}
                            className={`relative flex flex-col justify-between border ${
                                a.unlocked
                                    ? 'border-ritual-red bg-ritual-surface text-ritual-bone'
                                    : 'border-ritual-border-2 bg-ritual-panel text-ritual-gray-text'
                            }`}
                        >
                            {/* Top stub header */}
                            <div
                                className={`flex items-center justify-between gap-2 px-3.5 py-2 border-b border-dashed ${
                                    a.unlocked ? 'border-ritual-red/40' : 'border-ritual-border-2'
                                }`}
                            >
                                <span className="font-label text-[11px] tracking-[0.16em] uppercase tabular-nums text-ritual-gray-text">
                                    N° {serial}
                                </span>
                                <span
                                    className={`font-label text-[11px] tracking-[0.16em] uppercase ${
                                        a.unlocked ? 'text-ritual-red' : 'text-ritual-gray-text'
                                    }`}
                                >
                                    {a.unlocked ? 'Emitido' : 'Por emitir'}
                                </span>
                            </div>

                            {/* Ticket perforation notches */}
                            <span
                                aria-hidden="true"
                                className={`absolute -left-[5px] top-[29px] h-2.5 w-2.5 rounded-full bg-ritual-bg border-r ${
                                    a.unlocked ? 'border-ritual-red' : 'border-ritual-border-2'
                                }`}
                            />
                            <span
                                aria-hidden="true"
                                className={`absolute -right-[5px] top-[29px] h-2.5 w-2.5 rounded-full bg-ritual-bg border-l ${
                                    a.unlocked ? 'border-ritual-red' : 'border-ritual-border-2'
                                }`}
                            />

                            {/* Main ticket body */}
                            <div className="flex-1 px-3.5 pt-3 pb-3.5 flex flex-col justify-between gap-3">
                                <div>
                                    <b
                                        className={`block font-display text-xl uppercase leading-none tracking-[0.02em] ${
                                            a.unlocked ? 'text-ritual-bone' : 'text-ritual-gray-light-2'
                                        }`}
                                    >
                                        {a.label}
                                    </b>
                                    <p className="mt-1.5 text-xs leading-snug text-ritual-gray-text">
                                        {a.description}
                                    </p>
                                </div>

                                <div>
                                    <div className="flex items-baseline justify-between gap-2">
                                        <span
                                            className={`font-label text-xs tracking-[0.08em] tabular-nums ${
                                                a.unlocked ? 'text-ritual-bone' : 'text-ritual-gray-text'
                                            }`}
                                        >
                                            {a.detail}
                                        </span>
                                        {!a.unlocked && (
                                            <span className="font-label text-[11px] tracking-[0.1em] text-ritual-gray-text tabular-nums">
                                                {pct}%
                                            </span>
                                        )}
                                    </div>

                                    {!a.unlocked && (
                                        <div
                                            className="mt-1.5 h-1 w-full bg-ritual-border overflow-hidden"
                                            role="progressbar"
                                            aria-label={`Progreso de ${a.label}`}
                                            aria-valuenow={Math.min(a.current, a.target)}
                                            aria-valuemin={0}
                                            aria-valuemax={a.target}
                                        >
                                            <div
                                                className="h-full bg-ritual-red/80 transition-[width] duration-300 motion-reduce:transition-none"
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>
                        </li>
                    )
                })}
            </ul>
        </section>
    )
}
