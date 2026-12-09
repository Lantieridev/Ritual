import { requireModeratorPage } from '@/src/core/auth/moderator-guard'
import {
  listAllFeaturedEvents,
  listCandidateEventsForFeatured,
} from '@/src/domains/events/featured-events'
import { FeaturedEventsManager } from '@/src/domains/admin/components/FeaturedEventsManager'

export default async function AdminFeaturedEventsPage() {
  await requireModeratorPage()
  const [items, candidates] = await Promise.all([
    listAllFeaturedEvents(),
    listCandidateEventsForFeatured(),
  ])

  return (
    <div className="p-6 md:p-10 max-w-4xl">
      <header className="mb-8">
        <p className="font-label text-ritual-micro tracking-[0.24em] text-ritual-red-hover uppercase">
          Curaduría
        </p>
        <h1 className="font-display text-4xl uppercase text-ritual-bone mt-1">
          Eventos Destacados
        </h1>
        <p className="text-sm text-ritual-gray-light-2 mt-2">
          Controlá qué shows aparecen en el slider principal del inicio. Si no hay ninguno activo, se muestran los próximos eventos del catálogo.
        </p>
      </header>

      <FeaturedEventsManager items={items} candidates={candidates} />
    </div>
  )
}
