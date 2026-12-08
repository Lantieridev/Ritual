import { FallbackImage } from '@/src/domains/demo/FallbackImage'

interface DemoPhotoStripProps {
  photos: Array<{ id: string; url: string; caption: string | null }>
}

/** Read-only photos of a sample show: the visitor cannot upload without an account. */
export function DemoPhotoStrip({ photos }: DemoPhotoStripProps) {
  if (photos.length === 0) return null
  return (
    <div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {photos.map((photo) => (
          <li key={photo.id} className="relative aspect-[4/3] overflow-hidden border border-ritual-border bg-ritual-panel">
            <FallbackImage src={photo.url} alt={photo.caption ?? 'Foto de muestra'} fill className="object-cover" sizes="(max-width: 640px) 50vw, 240px" />
          </li>
        ))}
      </ul>
      <p className="font-body text-xs text-ritual-gray-text mt-3">Fotos de muestra. Con tu cuenta subís las tuyas.</p>
    </div>
  )
}
