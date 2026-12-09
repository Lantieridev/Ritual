export function generateWebApplicationJsonLd(baseUrl: string, locale: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "RITUAL",
    url: baseUrl,
    applicationCategory: "EntertainmentApplication",
    operatingSystem: "Web",
    inLanguage: locale === "en" ? "en" : "es",
    description:
      locale === "en"
        ? "Concert logbook platform: schedules, tours, ticket stubs, and live memories."
        : "Plataforma de gestión de recitales: itinerarios, giras y memoria en vivo.",
  };
}

export function generateMusicGroupJsonLd(
  artist: { id: string; name: string; genre?: string | null },
  baseUrl: string
) {
  return {
    "@context": "https://schema.org",
    "@type": "MusicGroup",
    name: artist.name,
    url: `${baseUrl}/artists/${artist.id}`,
    ...(artist.genre ? { genre: artist.genre } : {}),
  };
}

export function generateMusicVenueJsonLd(
  venue: { id: string; name: string; city?: string | null; address?: string | null },
  baseUrl: string
) {
  return {
    "@context": "https://schema.org",
    "@type": "MusicVenue",
    name: venue.name,
    url: `${baseUrl}/venues/${venue.id}`,
    ...(venue.city || venue.address
      ? {
          address: {
            "@type": "PostalAddress",
            ...(venue.address ? { streetAddress: venue.address } : {}),
            ...(venue.city ? { addressLocality: venue.city } : {}),
          },
        }
      : {}),
  };
}

export function generateFestivalJsonLd(
  festival: {
    id: string;
    name: string;
    startDate?: string | null;
    endDate?: string | null;
    city?: string | null;
  },
  baseUrl: string
) {
  return {
    "@context": "https://schema.org",
    "@type": "Festival",
    name: festival.name,
    url: `${baseUrl}/festivals/${festival.id}`,
    ...(festival.startDate ? { startDate: festival.startDate } : {}),
    ...(festival.endDate ? { endDate: festival.endDate } : {}),
    ...(festival.city
      ? {
          location: {
            "@type": "Place",
            address: {
              "@type": "PostalAddress",
              addressLocality: festival.city,
            },
          },
        }
      : {}),
  };
}
