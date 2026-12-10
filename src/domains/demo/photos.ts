/**
 * Real photos for the sample records, served by third-party endpoints: nothing
 * is stored in the repository. Each record lists its sources in the order they
 * are tried, each with its own credit. When all of them fail, the local stage
 * artwork takes over.
 */
export interface PhotoSource {
  src: string
  author: string
  license: string
  page: string
}

export interface DemoPhoto {
  subject: string
  sources: readonly PhotoSource[]
}

function commons(src: string, file: string, author: string, license: string): PhotoSource {
  return { src, author, license, page: `https://commons.wikimedia.org/wiki/File:${file}` }
}

/** Promotional artist picture from Deezer's key-less catalogue. No free licence is declared for it. */
function deezer(artistId: number, hash: string): PhotoSource {
  return {
    src: `https://cdn-images.dzcdn.net/images/artist/${hash}/1000x1000-000000-80-0-0.jpg`,
    author: 'Deezer',
    license: 'imagen promocional del catálogo',
    page: `https://www.deezer.com/artist/${artistId}`,
  }
}

const UPLOAD = 'https://upload.wikimedia.org/wikipedia/commons'
const THUMB = 'https://thumb.wikimedia.org/wikipedia/commons/thumb'
const BANDALOS = 'Bandalos_Chinos_-_KEXP_en_vivo_desde_Argentina_D%C3%ADa_1_%2852373157948%29.jpg'

export const DEMO_PHOTOS: Readonly<Record<string, DemoPhoto>> = {
  'demo-artist-1': {
    subject: 'Divididos',
    sources: [
      commons(`${THUMB}/9/95/Divididos_RioCuarto.jpg/1920px-Divididos_RioCuarto.jpg`, 'Divididos_RioCuarto.jpg', 'FrancoRossi1905', 'CC0'),
      deezer(10911, '6a546f8f30dc816d289dca79ac61c7b0'),
    ],
  },
  'demo-artist-2': {
    subject: 'Las Pelotas',
    sources: [
      commons(`${UPLOAD}/e/ea/Las_Pelotas_en_2011.jpg`, 'Las_Pelotas_en_2011.jpg', 'Damian Zanini', 'CC BY-SA 2.0'),
      deezer(16252, '60bf88699c8e9d94ee1c7451f1eff77e'),
    ],
  },
  'demo-artist-3': {
    subject: 'Bandalos Chinos',
    sources: [
      commons(
        `${THUMB}/8/8d/${BANDALOS}/1920px-${BANDALOS}`,
        'Bandalos_Chinos_-_KEXP_en_vivo_desde_Argentina_D%C3%ADa_1_(52373157948).jpg',
        'Ministerio de Cultura de la Nación',
        'CC BY-SA 2.0',
      ),
      deezer(7194304, 'aa1fe2aeaa03b07222279b3d36f333c2'),
    ],
  },
  'demo-artist-4': {
    subject: 'Babasónicos',
    sources: [
      commons(`${UPLOAD}/2/2d/Babas%C3%B3nicosMadrid.jpg`, 'Babas%C3%B3nicosMadrid.jpg', 'Manuel Bartual', 'CC BY-SA 2.0'),
      deezer(4998, '269a02bd03a320ccaabf3986a1f96990'),
    ],
  },
  'demo-artist-5': {
    subject: 'El Mató a un Policía Motorizado',
    sources: [
      commons(`${THUMB}/6/6c/EMAUPM.jpg/1920px-EMAUPM.jpg`, 'EMAUPM.jpg', 'Nahuel Domínguez', 'CC BY-SA 4.0'),
      deezer(469543, '33868898f1a9613ce6040a1654bbc274'),
    ],
  },
  'demo-artist-6': {
    subject: 'Ciro y los Persas',
    sources: [
      commons(`${UPLOAD}/5/5f/LosPersasDileo.jpg`, 'LosPersasDileo.jpg', 'Damian Zanini', 'CC BY-SA 2.0'),
      deezer(6728521, '3ddf087795664da3378f6fca2dee96b0'),
    ],
  },
  'demo-artist-7': {
    subject: 'Conociendo Rusia',
    sources: [
      commons(`${UPLOAD}/9/94/MateoSujatovich.2026.jpg`, 'MateoSujatovich.2026.jpg', 'Palomacanepa', 'CC0'),
      deezer(14589669, '9c32cd6acd1e42f4f5cc6e07c615444b'),
    ],
  },
  'demo-venue-1': {
    subject: 'Estadio Obras Sanitarias',
    sources: [
      commons(`${UPLOAD}/a/ae/EstadioObrasSanitariasRecital.png`, 'EstadioObrasSanitariasRecital.png', 'Diablo del Oeste', 'CC BY-SA 4.0'),
    ],
  },
  'demo-venue-2': {
    subject: 'Luna Park',
    sources: [
      commons(`${THUMB}/f/f5/Luna_Park_2014.jpg/1920px-Luna_Park_2014.jpg`, 'Luna_Park_2014.jpg', 'Marco Correa', 'CC BY-SA 4.0'),
      {
        src: 'https://live.staticflickr.com/8606/28391124023_3dd1e3cb21_b.jpg',
        author: 'maxem fotos',
        license: 'CC BY-SA 2.0',
        page: 'https://www.flickr.com/photos/16435743@N05/28391124023',
      },
    ],
  },
  'demo-venue-3': {
    subject: 'Teatro Gran Rex',
    sources: [
      commons(
        `${THUMB}/b/bc/Cine_Teatro_Gran_Rex_Buenos_Aires.JPG/1920px-Cine_Teatro_Gran_Rex_Buenos_Aires.JPG`,
        'Cine_Teatro_Gran_Rex_Buenos_Aires.JPG',
        'Jrivell',
        'CC BY-SA 3.0',
      ),
    ],
  },
  'demo-venue-4': {
    subject: 'Estadio Único de La Plata',
    sources: [
      commons(
        `${UPLOAD}/9/97/Estadio_%C3%9Anico_Ciudad_de_La_Plata.jpg`,
        'Estadio_%C3%9Anico_Ciudad_de_La_Plata.jpg',
        'Wikiscioli',
        'CC BY-SA 4.0',
      ),
      {
        src: 'https://live.staticflickr.com/6102/6369017621_4d618c6e57_b.jpg',
        author: 'jackie_oh',
        license: 'CC BY-SA 2.0',
        page: 'https://www.flickr.com/photos/27264586@N00/6369017621',
      },
    ],
  },
  'demo-venue-5': {
    subject: 'Teatro del Libertador',
    sources: [commons(`${UPLOAD}/5/5f/Cordoba-teatrolibertador.JPG`, 'Cordoba-teatrolibertador.JPG', 'Cordobes', 'CC BY-SA 3.0')],
  },
}

/** Thumbnail widths Wikimedia serves; other sizes are rejected. */
const WIKIMEDIA_WIDTHS = [250, 330, 500, 960, 1280, 1920]

/** Picks the Wikimedia thumbnail that fits the requested width. */
export function wikimediaLoader({ src, width }: { src: string; width: number }): string {
  const standard = WIKIMEDIA_WIDTHS.find((candidate) => candidate >= width) ?? 1920
  return src.replace('/1920px-', `/${standard}px-`)
}

/** Local artwork that stands in for a sample photo. */
export function demoFallbackArtwork(key: string): string {
  const number = Number(key.split('-').pop()) || 1
  return `/demo/demo-artist-${((number - 1) % 18) + 1}.svg`
}

const KEY_BY_SRC = new Map(Object.entries(DEMO_PHOTOS).map(([key, photo]) => [photo.sources[0].src, key]))

/** Primary photo of a sample record, if it has one. */
export function demoPhotoSrc(key: string): string | null {
  return DEMO_PHOTOS[key]?.sources[0].src ?? null
}

/** Every URL worth trying for an image, in order. Non-sample images have only themselves. */
export function photoChain(src: string): string[] {
  const key = KEY_BY_SRC.get(src)
  if (!key) return [src]
  return [...DEMO_PHOTOS[key].sources.map((source) => source.src), demoFallbackArtwork(key)]
}

/** True when the URL is the primary photo of a sample record. */
export function isDemoPhotoSrc(src: string): boolean {
  return KEY_BY_SRC.has(src)
}
