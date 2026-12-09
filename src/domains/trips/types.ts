export interface Trip {
  id: string
  user_id: string
  name: string
  notes: string | null
  created_at: string
}

export interface TripEventSummary {
  id: string
  name: string | null
  date: string
  venue_name: string | null
}

export interface TripWithEvents extends Trip {
  events: TripEventSummary[]
}
