import { notFound } from 'next/navigation'
import { createClient } from '@/src/core/lib/supabase/server'
import { PublicProfileActions } from '@/src/domains/social/components/PublicProfileActions'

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

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>
}) {
  const { username } = await params
  const supabase = await createClient()

  const { data, error } = await supabase.rpc('get_public_profile', {
    target_username: username,
  })

  if (error || !data || data.length === 0) {
    notFound()
  }

  const profile = data[0] as PublicProfileRow
  const { data: { user } } = await supabase.auth.getUser()
  const isOwnProfile = user?.id === profile.id

  let initialFollowing = false
  if (user && !isOwnProfile) {
    const { data: followRow } = await supabase
      .from('user_follows')
      .select('follower_id')
      .eq('follower_id', user.id)
      .eq('following_id', profile.id)
      .maybeSingle()
    initialFollowing = Boolean(followRow)
  }

  return (
    <main className="max-w-3xl mx-auto px-6 py-12 space-y-8">
      <header className="space-y-3 border-b border-ritual-border-subtle pb-6">
        <p className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-red-hover">
          Perfil público
        </p>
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

      {user && !isOwnProfile && (
        <PublicProfileActions targetUserId={profile.id} initialFollowing={initialFollowing} />
      )}
    </main>
  )
}
