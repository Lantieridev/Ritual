import { redirect } from 'next/navigation'
import { createClient } from '@/src/core/lib/supabase/server'
import { SignOutButton, ProfileHubHeader, ProfileHubGrid, TwoFactorSection } from '@/src/domains/auth/components'
import { GoogleCalendarSection } from '@/src/domains/google-calendar/components/GoogleCalendarSection'
import { getGoogleCalendarStatus } from '@/src/domains/google-calendar/service'
import { findProfile } from '@/src/domains/auth/service'
import { listMyEvents } from '@/src/domains/events/service'
import { getStats } from '@/src/domains/stats/service'
import { summarizeExpenses } from '@/src/domains/expenses/service'
import { buildProfileHub } from '@/src/domains/auth/profile-hub-view'
import { safeHref } from '@/src/core/lib/validation'
import { routes } from '@/src/core/lib/routes'
import { canManageMfa, hasVerifiedFactor } from '@/src/core/auth/mfa'
import { isDemoAccount } from '@/src/core/auth/demo-flag'
import { LinkButton } from '@/src/core/components/ui'
import { PageShell, LanguageSwitcher } from '@/src/core/components/layout'

export const metadata = {
    title: 'Mi Perfil | RITUAL',
}

function monogram(name: string | null | undefined, fallback: string): string {
    const source = name?.trim() || fallback
    const parts = source.split(/\s+/).filter(Boolean)
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
    return source.slice(0, 2).toUpperCase()
}

interface ProfilePageProps {
    searchParams?: Promise<{ gcal?: string | string[] }>
}

export default async function ProfilePage({ searchParams }: ProfilePageProps = {}) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    const params = searchParams ? await searchParams : {}
    const rawGcal = Array.isArray(params.gcal) ? params.gcal[0] : params.gcal
    const oauthStatus = rawGcal === 'connected' || rawGcal === 'error' ? rawGcal : undefined
    const isDemo = isDemoAccount(user)

    const [profile, myEvents, stats, expensesSummary, gcalConnected] = await Promise.all([
        findProfile(user.id),
        listMyEvents(),
        getStats(),
        summarizeExpenses(user.id),
        isDemo ? Promise.resolve(false) : getGoogleCalendarStatus(),
    ])

    // Sólo el conteo para el sello del carnet — la lista completa (con orden,
    // agrupamiento por año y filtro Todos/Próximos/Vividos) vive en /agenda,
    // issue #65. listMyEvents ya trae nada más que attendance propia (no el
    // catálogo entero), así que este conteo no dispara una consulta extra.
    const wentCount = myEvents.filter((e) => e.attendance?.[0]?.status === 'went').length

    const displayName = profile?.full_name || user.email?.split('@')[0] || 'Sin nombre'
    const seal = monogram(profile?.full_name, user.email?.[0] ?? '?')

    // Hub mobile "Vos" (perfil-mobile). Las dos consultas se piden una sola
    // vez acá arriba y alimentan los dos árboles (escritorio y mobile), así
    // que agregar el hub no suma ninguna consulta.
    const currentYear = new Date().getFullYear()
    const hub = buildProfileHub({
        fullName: profile?.full_name ?? null,
        email: user.email ?? null,
        avatarUrl: profile?.avatar_url ?? null,
        memberSince: user.created_at ?? null,
        showsAttended: wentCount,
        uniqueArtists: stats.uniqueArtists,
        yearShows: stats.showsByYear[String(currentYear)] ?? 0,
        yearSpend: expensesSummary.byYear[String(currentYear)] ?? 0,
        year: currentYear,
    })

    return (
        <PageShell title="Mi Perfil" action={<span className="hidden md:flex"><SignOutButton /></span>}>
            {/* Mobile: hub "Vos" (perfil-mobile) — header con avatar/monograma,
                sheet "Tu cuenta" y grid 2x2 de atajos. Reemplaza el carnet de
                escritorio con la vista compacta de la spec; el logout de acá
                vive en el sheet, por eso el SignOutButton de arriba se oculta
                en mobile (D-6) en vez de mostrarse dos veces. */}
            <div className="md:hidden" data-testid="perfil-mobile">
                <ProfileHubHeader
                    eyebrow={hub.eyebrow}
                    displayName={hub.displayName}
                    monogram={hub.monogram}
                    avatarUrl={hub.avatarUrl}
                    statsLine={hub.statsLine}
                />
                <ProfileHubGrid cells={hub.cells} />
            </div>

            {/* Escritorio: carnet de socio + cuenta, sin cambios de este WU
                (Desktop Non-Regression). */}
            <div className="hidden md:block" data-testid="perfil-desktop">
                <div className="max-w-3xl mx-auto space-y-12">
                    {/* El carnet de socio: sello · datos · social */}
                    <section className="border border-ritual-border bg-ritual-surface p-6 md:p-8">
                        <div className="grid md:grid-cols-[auto_1fr_auto] gap-6 md:gap-10 items-start">
                            {/* Sello */}
                            <div className="w-24 h-24 shrink-0 border-2 border-ritual-red flex items-center justify-center mx-auto md:mx-0">
                                <span className="font-display text-4xl text-ritual-red-hover">{seal}</span>
                            </div>

                            {/* Datos */}
                            <div className="text-center md:text-left">
                                <p className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text">Socio Ritual</p>
                                <h2 className="font-display text-3xl uppercase text-ritual-bone mt-1">{displayName}</h2>
                                <p className="font-label text-xs text-ritual-gray-text">@{profile?.username || 'usuario'}</p>
                                {profile?.bio && <p className="font-body text-sm text-ritual-gray-light-3 mt-3 whitespace-pre-wrap">{profile.bio}</p>}
                                <div className="flex flex-wrap justify-center md:justify-start gap-4 mt-4 font-label text-xs text-ritual-gray-text">
                                    {profile?.location && <span>📍 {profile.location}</span>}
                                    {safeHref(profile?.website) && (
                                        <a href={safeHref(profile?.website)!} target="_blank" rel="noopener noreferrer" className="text-ritual-red-hover hover:underline">
                                            {profile!.website!.replace(/^https?:\/\//, '')}
                                        </a>
                                    )}
                                </div>
                            </div>

                            {/* Cifras */}
                            <div className="flex md:flex-col gap-6 md:gap-2 justify-center font-figure text-2xl text-ritual-bone text-center md:text-right shrink-0">
                                <div>
                                    {wentCount}
                                    <p className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text mt-0.5">shows</p>
                                </div>
                            </div>
                        </div>

                        <div className="pt-4 mt-4 border-t border-ritual-border-subtle flex flex-wrap gap-3">
                            <LinkButton href={routes.agenda} className="px-5 py-2">
                                Ver mi agenda
                            </LinkButton>
                            {/* Los logros en sí (issue #61) viven en /stats, calculados junto
                                al resto de las estadísticas — evita duplicar el fetch acá. */}
                            <LinkButton href={routes.stats} variant="secondary" className="px-5 py-2">
                                Ver mis logros
                            </LinkButton>
                            <LinkButton href={routes.profile + '/edit'} variant="secondary" className="px-5 py-2">
                                Editar carnet
                            </LinkButton>
                            {/* Ventana y plantilla del checklist pre-show — issue #9 */}
                            <LinkButton href={routes.showMode} variant="secondary" className="px-5 py-2">
                                Modo recital
                            </LinkButton>
                        </div>
                    </section>

                    {/* Cuenta */}
                    <section>
                        <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-3">Cuenta</h2>
                        <div className="border border-ritual-border-subtle bg-ritual-surface p-4 space-y-4">
                            <div>
                                <p className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text">Correo electrónico</p>
                                <p className="font-body text-ritual-bone mt-1">{user.email}</p>
                            </div>
                            <div className="pt-4 border-t border-ritual-border-subtle flex items-center justify-between gap-4">
                                <p className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text">Idioma / Language</p>
                                <LanguageSwitcher />
                            </div>
                        </div>
                    </section>
                </div>
            </div>

            {/* Secciones de Perfil: Logros, Gastos, Wrapped, Agenda, Wishlist */}
            <div className="max-w-3xl mx-auto mt-10 space-y-6" data-testid="perfil-sections">
                <nav
                    aria-label="Secciones de Perfil"
                    className="flex flex-wrap items-center gap-2 border-b border-ritual-border-subtle pb-3"
                >
                    {[
                        { href: '#logros', label: 'Logros' },
                        { href: '#gastos', label: 'Gastos' },
                        { href: '#wrapped', label: 'Wrapped' },
                        { href: '#agenda', label: 'Agenda' },
                        { href: '#wishlist', label: 'Wishlist' },
                    ].map((item) => (
                        <a
                            key={item.href}
                            href={item.href}
                            className="inline-flex items-center min-h-[32px] px-3 py-1 border border-ritual-border-subtle bg-ritual-surface hover:bg-ritual-surface-high font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-light hover:text-white transition-colors"
                        >
                            {item.label}
                        </a>
                    ))}
                </nav>

                <div className="grid sm:grid-cols-2 gap-4">
                    <section id="logros" className="scroll-mt-24 border border-ritual-border-subtle bg-ritual-surface p-4 flex flex-col justify-between gap-3">
                        <div>
                            <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text">Logros</h2>
                            <p className="font-body text-sm text-ritual-gray-light mt-1">Medallas e hitos de tu historial en vivo.</p>
                        </div>
                        <LinkButton href={`${routes.stats}#logros`} variant="secondary" className="min-h-[36px] self-start">
                            Ver logros
                        </LinkButton>
                    </section>

                    <section id="gastos" className="scroll-mt-24 border border-ritual-border-subtle bg-ritual-surface p-4 flex flex-col justify-between gap-3">
                        <div>
                            <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text">Gastos</h2>
                            <p className="font-body text-sm text-ritual-gray-light mt-1">Entradas, traslados y consumo por año.</p>
                        </div>
                        <LinkButton href={routes.expenses.list} variant="secondary" className="min-h-[36px] self-start">
                            Abrir gastos
                        </LinkButton>
                    </section>

                    <section id="wrapped" className="scroll-mt-24 border border-ritual-border-subtle bg-ritual-surface p-4 flex flex-col justify-between gap-3">
                        <div>
                            <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text">Wrapped</h2>
                            <p className="font-body text-sm text-ritual-gray-light mt-1">Tu resumen anual de shows y artistas.</p>
                        </div>
                        <LinkButton href={routes.wrapped} variant="secondary" className="min-h-[36px] self-start">
                            Ver Wrapped
                        </LinkButton>
                    </section>

                    <section id="agenda" className="scroll-mt-24 border border-ritual-border-subtle bg-ritual-surface p-4 flex flex-col justify-between gap-3">
                        <div>
                            <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text">Agenda</h2>
                            <p className="font-body text-sm text-ritual-gray-light mt-1">Próximos shows y recitales vividos ({wentCount}).</p>
                        </div>
                        <LinkButton href={routes.agenda} variant="secondary" className="min-h-[36px] self-start">
                            Ir a mi agenda
                        </LinkButton>
                    </section>

                    <section id="wishlist" className="scroll-mt-24 border border-ritual-border-subtle bg-ritual-surface p-4 flex flex-col justify-between gap-3 sm:col-span-2">
                        <div>
                            <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text">Wishlist</h2>
                            <p className="font-body text-sm text-ritual-gray-light mt-1">Artistas que querés ver en vivo.</p>
                        </div>
                        <LinkButton href={routes.wishlist} variant="secondary" className="min-h-[36px] self-start">
                            Ver wishlist
                        </LinkButton>
                    </section>
                </div>
            </div>

            {/* La cuenta demo nunca ve esta sección (y el servidor igual la rechaza). */}
            {canManageMfa(user) && (
                <div className="max-w-3xl mx-auto mt-12" data-testid="perfil-mfa">
                    <TwoFactorSection enabled={hasVerifiedFactor(user)} />
                </div>
            )}

            {!isDemo && (
                <div className="max-w-3xl mx-auto mt-8" data-testid="perfil-google-calendar">
                    <GoogleCalendarSection initialConnected={gcalConnected} oauthStatus={oauthStatus} />
                </div>
            )}
        </PageShell>
    )
}
