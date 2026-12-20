import { gql } from 'urql'

// Todo lo que el form escribe pasa por GraphQL: ya no llegan Server Actions
// inyectadas por prop, dispara las mutations directo.
export const FindOrCreateVenueMutation = gql`
  mutation FindOrCreateVenue($name: String!) {
    findOrCreateVenue(name: $name) { id error }
  }
`
export const FindOrCreateArtistMutation = gql`
  mutation FindOrCreateArtist($name: String!) {
    findOrCreateArtist(name: $name) { id error }
  }
`
export const CreateEventMutation = gql`
  mutation CreateEvent($input: EventCreateInput!) {
    createEvent(input: $input) { id error }
  }
`
export const UpdateEventMutation = gql`
  mutation UpdateEvent($id: ID!, $input: EventUpdateInput!) {
    updateEvent(id: $id, input: $input) { error }
  }
`
export const SetAttendanceStatusMutation = gql`
  mutation SetAttendanceStatus($eventId: ID!, $status: AttendanceStatus!) {
    setAttendanceStatus(eventId: $eventId, status: $status) { error }
  }
`
export const SaveMemoryMutation = gql`
  mutation SaveMemory($eventId: ID!, $rating: Int, $review: String) {
    saveMemory(eventId: $eventId, rating: $rating, review: $review) { error }
  }
`
