import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/src/core/lib/supabase/server'
import { PublicProfileActions } from '@/src/domains/social/components/PublicProfileActions'
import { ShareProfileButton } from '@/src/domains/social/components/ShareProfileButton'

interface PublicProfileRow {
  id: string
  username: string
  avatar_url: string | null
  bio: string | null
  location: string | null
  followers_count: number
  following_count: number
  attended_shows_count: number
}

interface RecentShowItem {
  id: string
  name: string
  date: string
  venueName: string | null
}

const DEMO_PUBLIC_PROFILE: PublicProfileRow = {
  id: 'demo',
  username: 'demo',
  avatar_url: null,
  bio: 'Cuenta de muestra de RITUAL — explorá cómo se ve un perfil público.',
  location: 'Buenos Aires, AR',
  followers_count: 128,
  following_count: 42,
  attended_shows_count: 47,
}

const DEMO_RECENT_SHOWS: RecentShowItem[] = [
  { id: 'demo-1', name: 'Bandalos Chinos', date: '2026-03-14', venueName: 'Estadio Obras' },
  { id: 'demo-2', name: 'El Mató a un Policía Motorizado', date: '2026-02-21', venueName: 'C Complejo Art Media' },
  { id: 'demo-3', name: 'Conociendo Rusia', date: '2026-01-18', venueName: 'Movistar Arena' },
]

const DEMO_TOP_ARTISTS = ['Bandalos Chinos', 'El Mató', 'Conociendo Rusia']
const DEMO_TOP_VENUES = ['Estadio Obras', 'Movistar Arena', 'Niceto Club']
const DEMO_ACHIEVEMENTS = ['10+ Shows', '5+ Sedes', 'Primera Fila']

async function loadPublicProfile(username: string): Promise<PublicProfileRow | null> {
  if (username === 'demo') {
    return DEMO_PUBLIC_PROFILE
  }
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('get_public_profile', {
    target_username: username,
  })
  if (error || !data || data.length === 0) {
    return null
  }
  return data[0] as PublicProfileRow
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>
}): Promise<Metadata> {
  const { username } = await params
  const profile = await loadPublicProfile(username)

  if (!profile) {
    return {
      title: `@${username}`,
    }
  }

  const title = `@${profile.username}`
  const description =
    profile.bio ||
    `${profile.attended_shows_count} shows asistidos en RITUAL${profile.location ? ` · ${profile.location}` : ''}.`

  return {
    title,
    description,
    openGraph: {
      title: `${title} | RITUAL`,
      description,
      type: 'profile',
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | RITUAL`,
      description,
    },
  }
}

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>
}) {
  const { username } = await params
  const profile = await loadPublicProfile(username)

  if (!profile) {
    notFound()
  }

  const isDemo = username === 'demo'
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const isOwnProfile = !isDemo && user?.id === profile.id

  let initialFollowing = false
  if (!isDemo && user && !isOwnProfile) {
    const { data: followRow } = await supabase
      .from('user_follows')
      .select('follower_id')
      .eq('follower_id', user.id)
      .eq('following_id', profile.id)
      .maybeSingle()
    initialFollowing = Boolean(followRow)
  }

  let recentShows: RecentShowItem[] = isDemo ? DEMO_RECENT_SHOWS : []
  if (!isDemo) {
    const { data: attendanceRows } = await supabase
      .from('user_attendance')
      .select('event_id, events(id, name, date, venues(name))')
      .eq('user_id', profile.id)
      .eq('status', 'went')
      .order('created_at', { ascending: false })
      .limit(5)

    recentShows = (attendanceRows ?? [])
      .map((row: Record<string, unknown>) => {
        const ev = row.events as { id?: string; name?: string; date?: string; venues?: { name?: string } | null } | null
        if (!ev?.id || !ev.name) return null
        return {
          id: ev.id,
          name: ev.name,
          date: ev.date ?? '',
          venueName: ev.venues?.name ?? null,
        }
      })
      .filter((x): x is RecentShowItem => x !== null)
  }

  return (
    <main className="max-w-3xl mx-auto px-6 py-12 space-y-8">
      <header className="space-y-3 border-b border-ritual-border-subtle pb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-red-hover">
            {isDemo ? 'Perfil público (Demo)' : 'Perfil público'}
          </p>
          <div className="flex items-center gap-3">
            <Link
              href={`/u/${encodeURIComponent(profile.username)}/wrapped`}
              className="inline-flex items-center border border-ritual-red px-4 py-2 font-label text-ritual-micro tracking-[0.16em] uppercase text-ritual-red hover:bg-ritual-red hover:text-ritual-white transition-colors"
            >
              Ver Wrapped
            </Link>
            <ShareProfileButton username={profile.username} />
          </div>
        </div>
        <h1 className="font-display text-5xl uppercase text-ritual-bone">
          @{profile.username}
        </h1>
        {profile.location && (
          <p className="font-label text-xs uppercase text-ritual-gray-text">{profile.location}</p>
        )}
        {profile.bio && (
          <p className="font-body text-sm text-ritual-gray-light-3">{profile.bio}</p>
        )}
      </header>

      <section className="grid grid-cols-3 gap-4 border-b border-ritual-border-subtle pb-6">
        <div>
          <p className="font-display text-3xl text-ritual-bone">{profile.attended_shows_count}</p>
          <p className="font-label text-ritual-micro uppercase text-ritual-gray-text">Shows</p>
        </div>
        <div>
          <p className="font-display text-3xl text-ritual-bone">{profile.followers_count}</p>
          <p className="font-label text-ritual-micro uppercase text-ritual-gray-text">Seguidores</p>
        </div>
        <div>
          <p className="font-display text-3xl text-ritual-bone">{profile.following_count}</p>
          <p className="font-label text-ritual-micro uppercase text-ritual-gray-text">Siguiendo</p>
        </div>
      </section>

      {recentShows.length > 0 && (
        <section className="space-y-3 border-b border-ritual-border-subtle pb-6">
          <h2 className="font-label text-ritual-micro tracking-[0.18em] uppercase text-ritual-gray-text">
            Últimos shows
          </h2>
          <ul className="space-y-2">
            {recentShows.map((show) => (
              <li
                key={show.id}
                className="flex items-center justify-between border border-ritual-border bg-ritual-panel px-4 py-3"
              >
                <div>
                  <p className="font-figure text-base text-ritual-white">{show.name}</p>
                  {show.venueName && (
                    <p className="font-body text-xs text-ritual-gray-text">{show.venueName}</p>
                  )}
                </div>
                {show.date && (
                  <span className="font-label text-ritual-micro text-ritual-gray-text">
                    {show.date.slice(0, 10)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {isDemo && (
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-ritual-border-subtle pb-6">
          <div className="border border-ritual-border bg-ritual-panel p-4">
            <h2 className="font-label text-ritual-micro tracking-[0.16em] uppercase text-ritual-red mb-2">
              Top artistas
            </h2>
            <p className="font-body text-sm text-ritual-gray-light-3">
              {DEMO_TOP_ARTISTS.join(' · ')}
            </p>
          </div>
          <div className="border border-ritual-border bg-ritual-panel p-4">
            <h2 className="font-label text-ritual-micro tracking-[0.16em] uppercase text-ritual-red mb-2">
              Top sedes
            </h2>
            <p className="font-body text-sm text-ritual-gray-light-3">
              {DEMO_TOP_VENUES.join(' · ')}
            </p>
          </div>
          <div className="border border-ritual-border bg-ritual-panel p-4">
            <h2 className="font-label text-ritual-micro tracking-[0.16em] uppercase text-ritual-red mb-2">
              Logros
            </h2>
            <p className="font-body text-sm text-ritual-gray-light-3">
              {DEMO_ACHIEVEMENTS.join(' · ')}
            </p>
          </div>
        </section>
      )}

      {!isDemo && user && !isOwnProfile && (
        <PublicProfileActions targetUserId={profile.id} initialFollowing={initialFollowing} />
      )}
    </main>
  )
}
