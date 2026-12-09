import { ReactNode } from 'react'
import { requireModeratorPage } from '@/src/core/auth/moderator-guard'
import { createClient } from '@/src/core/lib/supabase/server'
import { AdminHeader } from './AdminHeader'

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireModeratorPage()

  const supabase = await createClient()
  const { count } = await supabase
    .from('discovered_events')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'pending')

  return (
    <div className="min-h-dvh bg-ritual-panel flex flex-col">
      <AdminHeader pendingCount={count ?? 0} />
      <main className="flex flex-1 flex-col min-w-0">{children}</main>
    </div>
  )
}
