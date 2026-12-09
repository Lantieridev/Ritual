/** Names the catalogue a picture comes from and links back to the artist there. */
export function PhotoCredit({ credit, className = '' }: { credit: { label: string; href: string } | null; className?: string }) {
  if (!credit) return null
  return (
    <a
      href={credit.href}
      target="_blank"
      rel="noopener noreferrer"
      className={`font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-light-2 bg-ritual-bg/60 px-2 py-1 hover:text-ritual-bone transition-colors ${className}`}
    >
      Foto: {credit.label}
    </a>
  )
}
