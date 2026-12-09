import { notFound } from 'next/navigation'
import { AdminHeader } from '@/app/admin/AdminHeader'
import { Harness } from './Harness'

export const dynamic = 'force-dynamic'

/**
 * Review screen with mock data and no backend, for the keyboard e2e spec.
 * Available in `next dev`, and in a production build only when CI sets E2E_HARNESS=1.
 */
export default function DevDiscoveredPage() {
  if (process.env.NODE_ENV === 'production' && process.env.E2E_HARNESS !== '1') notFound()

  return (
    <div className="min-h-dvh bg-ritual-panel flex flex-col">
      <AdminHeader pendingCount={8} />
      <main className="flex flex-1 flex-col min-w-0">
        <Harness />
      </main>
    </div>
  )
}
