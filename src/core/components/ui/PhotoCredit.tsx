const LICENSE_URLS: Record<string, string> = {
  'CC BY 2.0': 'https://creativecommons.org/licenses/by/2.0/',
  'CC BY-SA 2.0': 'https://creativecommons.org/licenses/by-sa/2.0/',
  'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/',
  'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
}

export interface PhotoCreditInfo {
  label: string
  href: string | null
  license?: string | null
  licenseHref?: string | null
}

/** Names the author/catalogue a picture comes from and links to the source and licence. */
export function PhotoCredit({ credit, className = '' }: { credit: PhotoCreditInfo | null; className?: string }) {
  if (!credit) return null
  const licenseUrl = credit.licenseHref ?? (credit.license ? LICENSE_URLS[credit.license] : undefined)

  return (
    <span
      className={`font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-light-2 bg-ritual-bg/60 px-2 py-1 ${className}`}
    >
      Foto:{' '}
      {credit.href ? (
        <a
          href={credit.href}
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-ritual-bone transition-colors underline decoration-ritual-gray-light-2/40 underline-offset-2"
        >
          {credit.label}
        </a>
      ) : (
        <span>{credit.label}</span>
      )}
      {credit.license && (
        <>
          {' · '}
          {licenseUrl ? (
            <a
              href={licenseUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-ritual-bone transition-colors underline decoration-ritual-gray-light-2/40 underline-offset-2"
            >
              {credit.license}
            </a>
          ) : (
            <span>{credit.license}</span>
          )}
        </>
      )}
    </span>
  )
}
