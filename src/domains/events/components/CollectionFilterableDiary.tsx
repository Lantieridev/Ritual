'use client'

import { useMemo, useState } from 'react'
import type { CollectionView, DiaryRow } from '../collection-diary'
import { CollectionDiaryGrid } from './CollectionDiaryGrid'
import { CollectionDiaryList } from './CollectionDiaryList'

interface CollectionFilterableDiaryProps {
  rows: DiaryRow[]
  view: CollectionView
}

type TypeFilter = 'all' | 'recital' | 'festival'

export function CollectionFilterableDiary({ rows, view }: CollectionFilterableDiaryProps) {
  const [open, setOpen] = useState(false)
  const [year, setYear] = useState<string>('all')
  const [type, setType] = useState<TypeFilter>('all')
  const [genre, setGenre] = useState<string>('all')

  const years = useMemo(
    () => Array.from(new Set(rows.map((r) => r.year))).sort((a, b) => b - a),
    [rows]
  )

  const genres = useMemo(
    () => Array.from(new Set(rows.flatMap((r) => r.genres ?? []))).sort((a, b) => a.localeCompare(b)),
    [rows]
  )

  const hasActiveFilters = year !== 'all' || type !== 'all' || genre !== 'all'

  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      if (year !== 'all' && String(row.year) !== year) return false
      if (type !== 'all' && (row.type ?? 'recital') !== type) return false
      if (genre !== 'all' && !(row.genres ?? []).includes(genre)) return false
      return true
    })
  }, [rows, year, type, genre])

  function clearFilters() {
    setYear('all')
    setType('all')
    setGenre('all')
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="collection-filter-panel"
          onClick={() => setOpen((prev) => !prev)}
          className="inline-flex items-center gap-2 border border-ritual-border-subtle px-3 py-1.5 font-label text-ritual-micro uppercase tracking-[0.16em] text-ritual-bone hover:border-ritual-red transition-colors"
        >
          <span>Filtrar</span>
          {hasActiveFilters && (
            <span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-ritual-red" aria-hidden="true" />
          )}
        </button>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1 font-label text-ritual-micro uppercase tracking-[0.14em] text-ritual-gray-text hover:text-ritual-bone transition-colors"
          >
            <span>Limpiar filtros</span>
          </button>
        )}
      </div>

      {open && (
        <div
          id="collection-filter-panel"
          className="mb-6 grid gap-3 border border-ritual-border-subtle bg-ritual-surface/50 p-4 sm:grid-cols-3"
        >
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="collection-filter-year"
              className="font-label text-ritual-micro uppercase tracking-[0.16em] text-ritual-gray-text"
            >
              Año
            </label>
            <select
              id="collection-filter-year"
              aria-label="Año"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="border border-ritual-border-subtle bg-ritual-bg px-2.5 py-1.5 text-sm text-ritual-bone"
            >
              <option value="all">Todos</option>
              {years.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="font-label text-ritual-micro uppercase tracking-[0.16em] text-ritual-gray-text">
              Tipo
            </span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tipo">
              {(
                [
                  ['all', 'Todos'],
                  ['recital', 'Recitales'],
                  ['festival', 'Festivales'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={type === value}
                  onClick={() => setType(value)}
                  className={`border px-2.5 py-1 font-label text-ritual-micro uppercase tracking-[0.14em] transition-colors ${
                    type === value
                      ? 'border-ritual-red bg-ritual-red/15 text-ritual-bone'
                      : 'border-ritual-border-subtle text-ritual-gray-text hover:text-ritual-bone'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="collection-filter-genre"
              className="font-label text-ritual-micro uppercase tracking-[0.16em] text-ritual-gray-text"
            >
              Género
            </label>
            <select
              id="collection-filter-genre"
              aria-label="Género"
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="border border-ritual-border-subtle bg-ritual-bg px-2.5 py-1.5 text-sm text-ritual-bone"
            >
              <option value="all">Todos</option>
              {genres.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {filteredRows.length === 0 ? (
        <div className="border border-ritual-border-subtle p-6 text-center">
          <p className="text-sm text-ritual-gray-text mb-3">
            Ningún show coincide con los filtros seleccionados.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="border border-ritual-red px-4 py-1.5 font-label text-ritual-micro uppercase tracking-[0.16em] text-ritual-bone hover:bg-ritual-red/15 transition-colors"
          >
            Limpiar filtros
          </button>
        </div>
      ) : view === 'lista' ? (
        <CollectionDiaryList rows={filteredRows} />
      ) : (
        <CollectionDiaryGrid rows={filteredRows} />
      )}
    </div>
  )
}
