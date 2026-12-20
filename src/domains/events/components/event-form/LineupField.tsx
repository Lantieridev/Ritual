import { Combobox, FormField } from '@/src/core/components/ui'
import type { Lineup } from './useLineup'

/** Artist picker with B2B grouping, driven by `useLineup`. */
export function LineupField({ lineup }: { lineup: Lineup }) {
  const {
    artistOptions,
    selectedArtists,
    b2bLinks,
    pendingLinkIds,
    soloArtists,
    addArtist,
    removeArtist,
    togglePendingLink,
    confirmB2bLink,
    unlinkGroup,
    artistLabel,
    handleCreateArtist,
  } = lineup

  return (
    <FormField
      label="Artistas en el lineup"
      id="artist-combobox"
      hint={
        selectedArtists.length >= 2
          ? 'Tocan dos o más a la vez (B2B)? Marcá sus casilleros y apretá "Vincular como B2B".'
          : undefined
      }
    >
      <div className="space-y-2">
        {b2bLinks.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {b2bLinks.map((ids) => (
              <li
                key={ids.join('-')}
                className="inline-flex items-center gap-1.5 rounded-full border border-ritual-red-hover/50 bg-ritual-red-hover/10 pl-3 pr-2 py-1 font-body text-sm text-ritual-bone"
              >
                {ids.map(artistLabel).join(' B2B ')}
                <button
                  type="button"
                  onClick={() => unlinkGroup(ids)}
                  aria-label={`Separar el B2B de ${ids.map(artistLabel).join(' y ')}`}
                  className="text-ritual-gray-text hover:text-ritual-bone transition-colors"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
        {soloArtists.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {soloArtists.map((a) => (
              <li
                key={a.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-ritual-border bg-ritual-surface pl-2 pr-2 py-1 font-body text-sm text-ritual-bone"
              >
                {selectedArtists.length >= 2 && (
                  <input
                    type="checkbox"
                    checked={pendingLinkIds.has(a.id)}
                    onChange={() => togglePendingLink(a.id)}
                    aria-label={`Marcar a ${a.label} para un B2B`}
                    className="accent-ritual-red-hover"
                  />
                )}
                {a.label}
                <button
                  type="button"
                  onClick={() => removeArtist(a.id)}
                  aria-label={`Quitar ${a.label} del lineup`}
                  className="text-ritual-gray-text hover:text-ritual-bone transition-colors"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
        {pendingLinkIds.size >= 2 && (
          <button
            type="button"
            onClick={confirmB2bLink}
            className="font-label text-ritual-micro tracking-[0.1em] uppercase text-ritual-red-hover hover:text-ritual-bone transition-colors"
          >
            Vincular como B2B ({pendingLinkIds.size})
          </button>
        )}
        <Combobox
          id="artist-combobox"
          options={artistOptions}
          excludeIds={new Set(selectedArtists.map((a) => a.id))}
          placeholder="Buscar artista o escribir uno nuevo..."
          onSelect={addArtist}
          onCreate={handleCreateArtist}
        />
      </div>
    </FormField>
  )
}
