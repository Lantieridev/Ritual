'use client'

import { useTransition } from 'react'
import type { FeaturedEventRow } from '@/src/domains/events/featured-events'
import {
  addFeaturedEventAction,
  toggleFeaturedEventAction,
  updateFeaturedOrderAction,
} from '@/app/admin/destacados/actions'

interface FeaturedEventsManagerProps {
  items: FeaturedEventRow[]
  candidates: Array<{ id: string; title: string; date: string }>
}

export function FeaturedEventsManager({ items, candidates }: FeaturedEventsManagerProps) {
  const [isPending, startTransition] = useTransition()

  return (
    <div className="space-y-8">
      <form
        action={(fd) => startTransition(() => addFeaturedEventAction(fd))}
        className="flex flex-wrap items-end gap-4 rounded-lg border border-ritual-border-subtle bg-ritual-panel p-4"
      >
        <div className="flex-1 min-w-[240px]">
          <label htmlFor="featured-event-select" className="block font-label text-xs uppercase text-ritual-gray-light-2 mb-1">
            Evento
          </label>
          <select
            id="featured-event-select"
            name="eventId"
            required
            className="w-full rounded border border-ritual-border-subtle bg-ritual-bg px-3 py-2 text-sm text-ritual-bone"
          >
            <option value="">Seleccionar próximo evento...</option>
            {candidates.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title} ({ev.date.slice(0, 10)})
              </option>
            ))}
          </select>
        </div>

        <div className="w-28">
          <label htmlFor="featured-order-input" className="block font-label text-xs uppercase text-ritual-gray-light-2 mb-1">
            Orden
          </label>
          <input
            id="featured-order-input"
            name="displayOrder"
            type="number"
            defaultValue={items.length + 1}
            className="w-full rounded border border-ritual-border-subtle bg-ritual-bg px-3 py-2 text-sm text-ritual-bone"
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="rounded bg-ritual-red-hover px-4 py-2 font-label text-xs uppercase text-ritual-bone disabled:opacity-50"
        >
          Destacar
        </button>
      </form>

      <div className="space-y-3">
        {items.length === 0 ? (
          <p className="text-sm text-ritual-gray-light-2">
            No hay eventos destacados. El hero de inicio usa los próximos eventos del catálogo como fallback.
          </p>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-ritual-border-subtle bg-ritual-panel p-4"
            >
              <div>
                <p className="font-subtitle text-base text-ritual-bone">
                  {item.events?.title ?? item.event_id}
                </p>
                <p className="text-xs text-ritual-gray-light-2">
                  Orden: {item.display_order} · {item.is_active ? 'Activo' : 'Inactivo'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    startTransition(() => updateFeaturedOrderAction(item.id, Math.max(0, item.display_order - 1)))
                  }
                  className="rounded border border-ritual-border-subtle px-2.5 py-1 text-xs text-ritual-bone hover:bg-ritual-bg"
                >
                  Subir
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    startTransition(() => updateFeaturedOrderAction(item.id, item.display_order + 1))
                  }
                  className="rounded border border-ritual-border-subtle px-2.5 py-1 text-xs text-ritual-bone hover:bg-ritual-bg"
                >
                  Bajar
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    startTransition(() => toggleFeaturedEventAction(item.id, !item.is_active))
                  }
                  className="rounded border border-ritual-border-subtle px-3 py-1 text-xs text-ritual-bone hover:bg-ritual-bg"
                >
                  {item.is_active ? 'Desactivar' : 'Activar'}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
