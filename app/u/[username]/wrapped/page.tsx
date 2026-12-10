import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/src/core/lib/supabase/server'

interface PublicProfileRow {
  id: string
  username: string
  attended_shows_count: number
}

async function resolveWrappedProfile(username: string): Promise<PublicProfileRow | null> {
  if (username === 'demo') {
    return { id: 'demo', username: 'demo', attended_shows_count: 47 }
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
  const profile = await resolveWrappedProfile(username)
  const title = `@${profile?.username ?? username} — Wrapped`
  const description = profile
    ? `Resumen anual en vivo de @${profile.username}: ${profile.attended_shows_count} shows en RITUAL.`
    : `Wrapped en RITUAL`

  return {
    title,
    description,
    openGraph: {
      title: `${title} | RITUAL`,
      description,
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | RITUAL`,
      description,
    },
  }
}

export default async function PublicWrappedPage({
  params,
}: {
  params: Promise<{ username: string }>
}) {
  const { username } = await params
  const profile = await resolveWrappedProfile(username)
  if (!profile) {
    notFound()
  }

  return (
    <main className="max-w-3xl mx-auto px-6 py-12 space-y-8">
      <header className="space-y-3 border-b border-ritual-border-subtle pb-6">
        <p className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-red">
          RITUAL WRAPPED
        </p>
        <h1 className="font-display text-5xl uppercase text-ritual-bone">
          @{profile.username}
        </h1>
        <p className="font-body text-sm text-ritual-gray-light-3">
          {profile.attended_shows_count} shows asistidos en vivo.
        </p>
      </header>

      <div className="flex flex-wrap gap-3">
        <Link
          href={`/u/${encodeURIComponent(profile.username)}`}
          className="inline-flex items-center border border-ritual-border px-4 py-2 font-label text-ritual-micro tracking-[0.16em] uppercase text-ritual-bone hover:border-ritual-red transition-colors"
        >
          ← Volver al perfil
        </Link>
        <Link
          href="/wrapped"
          className="inline-flex items-center bg-ritual-red px-4 py-2 font-label text-ritual-micro tracking-[0.16em] uppercase text-ritual-white hover:opacity-90 transition-opacity"
        >
          Ver mi Wrapped
        </Link>
      </div>
    </main>
  )
}
