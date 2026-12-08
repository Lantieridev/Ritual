import { requireModeratorPage } from '@/src/core/auth/moderator-guard'
import { redirect } from 'next/navigation'
import { routes } from '@/src/core/lib/routes'

export default async function AdminIndex() {
  await requireModeratorPage()
  redirect(routes.admin.moderation.artists)
}
