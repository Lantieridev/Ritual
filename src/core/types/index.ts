/**
 * Tipos de dominio para RITUAL.
 * Alineados con el esquema en Supabase: events, lineups, attendance, expenses (personales).
 */

/**
 * Forma de retorno estándar para Server Actions: `error` opcional en fallo,
 * más los campos de éxito que necesite cada action (ej. `ActionResult<{ eventId: string }>`).
 * Reemplaza los ~6 tipos de retorno distintos que había hand-rolled en cada actions.ts.
 */
export type ErrorCodeType = 'VALIDATION' | 'UNAUTHENTICATED' | 'CONFLICT' | 'NOT_FOUND' | 'RATE_LIMITED' | 'SERVER_ERROR';

export type ActionResult<TData extends object = object> = { error?: string; errorCode?: ErrorCodeType } & TData

/** Artista. Participa en eventos a través de la tabla lineups (muchos a muchos). */
export interface Artist {
  id: string
  name: string
  genre?: string | null
  image_url?: string | null
  image_credit?: string | null
  image_license?: string | null
  image_source_url?: string | null
  spotify_id?: string | null
  status?: string
}

/** Payload mínimo para crear un artista (formulario). */
export interface ArtistCreateInput {
  name: string
  genre?: string
}

/** Sede del recital (venues). events.venue_id apunta aquí. */
export interface Venue {
  id: string
  name: string
  address?: string | null
  city?: string | null
  country?: string | null
  lat?: number | null
  lng?: number | null
  status?: string
}

/** Payload mínimo para crear una sede (formulario). */
export interface VenueCreateInput {
  name: string
  city?: string
  address?: string
  country?: string
}

/**
 * Fila de lineup: relación evento-artista con datos de la tabla lineups.
 * En las respuestas de Supabase viene anidada como lineups({ artists(...) }).
 */
export interface LineupRow {
  artists: Pick<Artist, 'id' | 'name' | 'genre' | 'image_url' | 'image_credit' | 'image_license' | 'image_source_url'>
  stage?: string | null
  start_time?: string | null
  is_headliner?: boolean
  /** Filas con el mismo b2b_group (no nulo) son un único set B2B — ver issue #56. */
  b2b_group?: string | null
}

/**
 * Evento base (tabla central events). Puede ser suelto o parte de un
 * festival — ver `festivals` + `festival_events` (tabla puente).
 */
export interface Event {
  id: string
  name: string | null
  date: string
  venue_id: string | null
  status?: string
  created_at?: string
  /**
   * Link manual a un proveedor de venta de entradas.
   * No auto-generado: ninguno de los dos expone una API o un patrón de URL
   * de búsqueda documentado (a diferencia de Ticketmaster), así que lo
   * completa quien carga el evento — ver issue #19.
   */
  ticket_url?: string | null
  /** Póster del show, completado desde Ticketmaster (issue #11). */
  poster_url?: string | null
  /**
   * false cuando el usuario no cargó hora: `date` guarda entonces la
   * medianoche local sólo para no perder el día. Ausente = hora conocida —
   * ver `isTimeKnown`.
   */
  time_known?: boolean
}

/**
 * Evento con relaciones expandidas (venue + lineups con artists).
 */
export interface EventWithRelations extends Event {
  // lat/lng incluidos para el clima exacto del show (issue #8) — sin esto
  // la página del evento no puede pedirle a Open-Meteo el punto correcto.
  venues: Pick<Venue, 'name' | 'city' | 'country' | 'lat' | 'lng'> | null
  lineups: LineupRow[] | null
}


/** Payload para crear un evento (nombre, fecha, sede, opcionalmente artistas del lineup). */
export interface EventCreateInput {
  name: string
  date: string
  venue_id: string
  artist_ids?: string[]
  /** Sub-listas de artist_ids que tocan en B2B entre sí — ver issue #56. */
  b2b_groups?: string[][]
  ticket_url?: string
}

/** Payload para actualizar un evento; artist_ids reemplaza todo el lineup. */
export interface EventUpdateInput {
  name?: string
  date?: string
  venue_id?: string
  artist_ids?: string[]
  /** Sub-listas de artist_ids que tocan en B2B entre sí — ver issue #56. */
  b2b_groups?: string[][]
  ticket_url?: string
}

/** Gasto personal (no compartido con otros usuarios). Tabla expenses. */
export interface Expense {
  id: string
  user_id: string
  amount: number
  category: string
  note?: string | null
  event_id?: string | null
  /** Set instead of event_id for festival-wide expenses (#13). */
  festival_id?: string | null
  date: string
  created_at?: string
}

/** Payload para crear un gasto (formulario). */
export interface ExpenseCreateInput {
  amount: number
  category: string
  note?: string
  event_id?: string
  /** Festival-wide expense; mutually exclusive with event_id (#13). */
  festival_id?: string
  date: string
  /** Client-generated UUID that makes a retried create idempotent (issue #10). */
  client_id?: string
}

/** Payload para actualizar un gasto (edición). */
export interface ExpenseUpdateInput {
  amount?: number
  category?: string
  note?: string
  event_id?: string
  date?: string
}

/** Respuesta GraphQL para un gasto. */
export interface GraphQLExpense {
  id: string
  userId: string
  amount: number
  category: string
  note?: string | null
  eventId?: string | null
  date: string
  createdAt?: string | null
}

/** Respuesta GraphQL para el resumen de gastos. */
export interface GraphQLExpenseSummary {
  total: number
  count: number
  byCategory: Record<string, number>
  byYear: Record<string, number>
}

/** Respuesta GraphQL para una sede. */
export interface GraphQLVenue {
  id: string
  name: string
  address?: string | null
  city?: string | null
  country?: string | null
  lat?: number | null
  lng?: number | null
}

/** Show del historial de una sede, tal como lo devuelve `Venue.events`. */
export interface GraphQLVenueEvent {
  id: string
  name: string | null
  date: string
  lineups: Array<{ artist: { name: string } }>
  /** zone: texto libre ("Campo General") — issue #28, "el plano" de la ficha de Sede. */
  attendance: Array<{ status: string; zone: string | null }>
}

/** Tip práctico crowdsourced sobre una sede (issue #60), tal como lo devuelve `Venue.tips`. */
export interface GraphQLVenueTip {
  id: string
  category: string
  body: string
  createdAt: string
}

/** Respuesta GraphQL para el detalle de una sede, con su historial de shows. */
export interface GraphQLVenueWithEvents extends GraphQLVenue {
  events: GraphQLVenueEvent[]
  tips: GraphQLVenueTip[]
}

/** Respuesta GraphQL para un artista. */
export interface GraphQLArtist {
  id: string
  name: string
  genre?: string | null
  imageUrl?: string | null
  imageCredit?: string | null
  imageLicense?: string | null
  imageSourceUrl?: string | null
  spotifyId?: string | null
}

/** Show del historial de un artista, tal como lo devuelve `Artist.events`. */
export interface GraphQLArtistEvent {
  id: string
  name: string | null
  date: string
  venue: { name: string; city: string | null } | null
  photos: Array<{ storagePath: string; caption: string | null }>
  attendance: Array<{ status: string; rating: number | null; review: string | null }>
}

/** Respuesta GraphQL para el detalle de un artista, con su historial de shows. */
export interface GraphQLArtistWithEvents extends GraphQLArtist {
  events: GraphQLArtistEvent[]
}

/** Respuesta GraphQL para un festival, con sus días y tu asistencia. */
export interface GraphQLFestival {
  id: string
  name: string
  edition: string | null
  startDate: string
  endDate: string | null
  venueId: string | null
  city: string | null
  country: string | null
  website: string | null
  posterUrl: string | null
  notes: string | null
  createdAt: string
  seenArtistIds?: string[]
  venue: { name: string; city: string | null } | null
  festivalEvents: Array<{
    id: string
    dayLabel: string | null
    event: {
      id: string
      name: string | null
      date: string
      lineups: Array<{
        artist: { id: string; name: string }
        stage: string | null
        startTime: string | null
      }>
    }
  }>
  festivalAttendance: Array<{ status: string; rating: number | null; review: string | null }>
}

/**
 * Formato normalizado para eventos provenientes de APIs externas
 * (Ticketmaster, Setlist.fm, etc.). Usado por addExternalEvent en actions.ts.
 */
/**
 * Formato normalizado para eventos provenientes de APIs externas
 * (Ticketmaster, Setlist.fm, Last.fm, etc.).
 * Reemplaza a TicketmasterEvent y ExternalEvent previos.
 */
export interface FutureEvent {
  id: string
  title: string
  datetime: string
  venue: {
    name: string
    city?: string | null
    country?: string | null
    /** Parsed via `parseCoord` (issue #81 — the ranking proximity factor); `null` when Ticketmaster didn't send a usable location. */
    lat?: number | null
    lng?: number | null
  }
  lineup: string[]
  url?: string
  image?: string
  priceRange?: { min: number; max: number; currency: string }
  genre?: string
  status?: string
}

export type UserRole = 'usuario' | 'moderador' | 'admin'

/**
 * Perfil público del usuario.
 */
export interface Profile {
  id: string
  role?: UserRole | null
  username?: string | null
  full_name?: string | null
  avatar_url?: string | null
  website?: string | null
  bio?: string | null
  location?: string | null
  updated_at?: string | null
  /** Cuándo terminó/saltó el tour de onboarding (issue #20). Null = todavía no lo vio. */
  onboarding_completed_at?: string | null
}
