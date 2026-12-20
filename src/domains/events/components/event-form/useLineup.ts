import { useState } from 'react'
import { useMutation } from 'urql'
import { unwrapMutation } from '@/src/graphql/mutation-result'
import type { ComboboxOption } from '@/src/core/components/ui'
import type { Artist, EventWithRelations } from '@/src/core/types'
import { FindOrCreateArtistMutation } from './mutations'

/** Lineup state of the event form: selected artists, B2B groups and new artists. */
export function useLineup(artists: Artist[], event: EventWithRelations | undefined) {
  const [, findOrCreateArtist] = useMutation(FindOrCreateArtistMutation)
  const [artistOptions, setArtistOptions] = useState<ComboboxOption[]>(() =>
    artists.map((a) => ({ id: a.id, label: a.name, sublabel: a.genre ?? undefined }))
  )
  const [selectedArtists, setSelectedArtists] = useState<ComboboxOption[]>(() => {
    if (!event?.lineups?.length) return []
    return event.lineups.map((row) => ({ id: row.artists.id, label: row.artists.name, sublabel: row.artists.genre ?? undefined }))
  })
  // Issue #56 (sets B2B): cada grupo es una lista de 2+ artist_id que tocan
  // juntos en el mismo slot. `pendingLinkIds` es la selección en curso antes
  // de confirmar "Vincular como B2B" -separada de b2bLinks porque no todo
  // clic en el checkbox debe crear un grupo, sólo al confirmar.
  const [b2bLinks, setB2bLinks] = useState<string[][]>(() => {
    if (!event?.lineups?.length) return []
    const byGroup = new Map<string, string[]>()
    for (const row of event.lineups) {
      if (!row.b2b_group) continue
      const list = byGroup.get(row.b2b_group) ?? []
      list.push(row.artists.id)
      byGroup.set(row.b2b_group, list)
    }
    return Array.from(byGroup.values()).filter((g) => g.length >= 2)
  })
  const [pendingLinkIds, setPendingLinkIds] = useState<Set<string>>(() => new Set())

  function addArtist(option: ComboboxOption) {
    setSelectedArtists((prev) => (prev.some((a) => a.id === option.id) ? prev : [...prev, option]))
  }

  function removeArtist(id: string) {
    setSelectedArtists((prev) => prev.filter((a) => a.id !== id))
    // Sacarlo también de cualquier grupo B2B -un grupo que se queda con
    // menos de 2 miembros deja de ser un B2B.
    setB2bLinks((prev) => prev.map((g) => g.filter((x) => x !== id)).filter((g) => g.length >= 2))
    setPendingLinkIds((prev) => {
      if (!prev.has(id)) return prev
      const next = new Set(prev)
      next.delete(id)
      return next
    })
  }

  function togglePendingLink(id: string) {
    setPendingLinkIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function confirmB2bLink() {
    if (pendingLinkIds.size < 2) return
    const ids = Array.from(pendingLinkIds)
    setB2bLinks((prev) => [
      // Un artista no puede estar en dos B2B a la vez -si ya estaba en otro
      // grupo, sale de ahí; si eso deja a ese grupo viejo con 1 solo
      // miembro, deja de contar como B2B.
      ...prev.map((g) => g.filter((id) => !ids.includes(id))).filter((g) => g.length >= 2),
      ids,
    ])
    setPendingLinkIds(new Set())
  }

  function unlinkGroup(ids: string[]) {
    setB2bLinks((prev) => prev.filter((g) => g !== ids))
  }

  const groupedArtistIds = new Set(b2bLinks.flat())
  const soloArtists = selectedArtists.filter((a) => !groupedArtistIds.has(a.id))
  function artistLabel(id: string): string {
    return selectedArtists.find((a) => a.id === id)?.label ?? '?'
  }

  async function handleCreateArtist(name: string) {
    const result = unwrapMutation<{ id?: string; error?: string }>(
      await findOrCreateArtist({ name }),
      'findOrCreateArtist',
      'No se pudo crear el artista.'
    )
    if (result.error || !result.id) return { error: result.error ?? 'No se pudo crear el artista.' }
    const option: ComboboxOption = { id: result.id, label: name }
    setArtistOptions((prev) => (prev.some((a) => a.id === option.id) ? prev : [...prev, option]))
    return option
  }

  return {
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
  }
}

export type Lineup = ReturnType<typeof useLineup>
