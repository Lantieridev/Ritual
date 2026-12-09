import { redirect } from 'next/navigation'
import { routes } from '@/src/core/lib/routes'

export default function StatsLogrosRedirectPage() {
    redirect(`${routes.stats}#logros`)
}
