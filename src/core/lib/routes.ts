/**
 * Rutas de la app en un solo lugar.
 * Facilita cambiar prefijos (ej. /app/events) o añadir i18n más adelante.
 * Cuando exista perfil de usuario: routes.profile(), routes.myEvents(), etc.
 */

export const routes = {
  home: '/',
  stats: '/stats',
  wishlist: '/wishlist',
  search: '/search',
  wrapped: '/wrapped',
  /** Todos los shows propios, con tabs Todos/Próximos/Vividos — issue #65. */
  agenda: '/agenda',
  /** Unifica los catálogos de artistas/sedes/festivales en pestañas. */
  collection: '/coleccion',
  /** Ajustes del modo recital activo: ventana y plantilla del checklist — issue #9. */
  showMode: '/modo-recital',
  /** Inbox de avisos y ajustes por tipo/canal — issue #6. */
  notifications: '/notificaciones',
  notificationSettings: '/notificaciones/ajustes',

  artists: {
    list: '/artists',
    new: '/artists/nuevo',
    detail: (id: string) => `/artists/${id}` as const,
  },

  venues: {
    list: '/venues',
    new: '/venues/nuevo',
    detail: (id: string) => `/venues/${id}` as const,
  },

  events: {
    list: '/',
    new: '/events/nuevo',
    search: '/buscar',
    detail: (id: string) => `/events/${id}` as const,
    edit: (id: string) => `/events/${id}/editar` as const,
    /** Vista de detalle de gastos de un recital puntual, con desglose por categoría — issue #7. */
    expenses: (id: string) => `/events/${id}/gastos` as const,
    /** Descarga .ics del show para cualquier app de calendario. */
    calendar: (id: string) => `/events/${id}/calendar.ics` as const,
  },

  /** Deep link de la banda de "Tu entrada de hoy" de vuelta a Home — abre el talón si el estado sigue siendo show-today (issue #82). */
  tonightTicket: '/?entrada=hoy',

  expenses: {
    list: '/expenses',
    new: '/expenses/nuevo',
    detail: (id: string) => `/expenses/${id}` as const,
    edit: (id: string) => `/expenses/${id}/editar` as const,
  },

  festivals: {
    list: '/festivals',
    new: '/festivals/nuevo',
    detail: (id: string) => `/festivals/${id}` as const,
  },

  // Admin & Moderation
  admin: {
    home: '/admin',
    featured: '/admin/destacados',
    discovered: '/admin/descubiertos',
    moderation: {
      artists: '/admin/moderacion/artistas',
      venues: '/admin/moderacion/sedes',
      events: '/admin/moderacion/eventos',
    },
  },

  // Auth
  login: '/login',
  signup: '/signup',
  credits: '/creditos',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  profile: '/profile',
  guestMenu: '/vos',
} as const
