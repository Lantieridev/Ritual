export const esAR = {
  common: {
    appName: "RITUAL",
    language: "Idioma",
    spanish: "Español",
    english: "Inglés",
    switchToLanguage: "Cambiar idioma a {language}",
  },
  layout: {
    skipToContent: "Saltar al contenido",
    nav: {
      home: "Inicio",
      agenda: "Agenda",
      buscar: "Buscar",
      archivo: "Archivo",
      stats: "Números",
      wrapped: "Wrapped",
      expenses: "Gastos",
      profile: "Perfil",
      coleccion: "Colección",
      vos: "Vos",
      hoy: "Hoy",
      notifications: "Notificaciones",
      notificationsAria: "Notificaciones",
      newShow: "+ Cargar show",
      newShowAria: "Cargar nuevo show",
      login: "Ingresar",
      primaryNavAria: "Navegación principal",
      mobileNavAria: "Navegación móvil",
    },
    footer: {
      tagline: "Tu agenda de recitales, giras y memoria en vivo.",
      archivo: "Archivo",
      credits: "Créditos",
      notifications: "Notificaciones",
    },
    demo: {
      badge: "Modo demo",
      message: "Datos de muestra, no es una cuenta real.",
      photos: "Fotos",
      createAccount: "Crear mi cuenta",
      exit: "Salir del demo",
    },
    heroSlider: {
      regionLabel: "Eventos destacados",
      previous: "Evento anterior",
      next: "Siguiente evento",
      pause: "Pausar rotación",
      play: "Reanudar rotación",
      slideOf: "Evento {current} de {total}",
      goToSlide: "Ir al evento {index}",
    },
  },
  onboarding: {
    stepLabel: "Paso {current} de {total}",
    welcome: {
      title: "Bienvenido a Ritual",
      subtitle: "Tu archivo personal de recitales, talones y agenda en vivo.",
      cta: "Empezar",
      skip: "Saltar por ahora",
    },
    artists: {
      title: "Elegí 3 artistas que sigas",
      subtitle: "Así te sugerimos shows pasados y próximos.",
      searchPlaceholder: "Buscá un artista...",
      selectedCount: "{count} de 3 elegidos",
      continue: "Continuar",
      skip: "Saltar este paso",
    },
    show: {
      title: "Sumá tu primer show",
      subtitle: "Marcá uno al que fuiste como \"Fui\" o cargá uno próximo.",
      markWent: "Fui",
      addUpcoming: "Agregar próximo show",
      skip: "Lo hago después",
    },
    talon: {
      title: "¡Acá está tu primer talón!",
      subtitle: "Cada recital al que fuiste queda guardado como talón en tu Archivo.",
      cta: "Ir al inicio",
    },
    checklist: {
      title: "Primeros pasos",
      progress: "{completed} de {total} completados",
      dismiss: "Ocultar guía",
      items: {
        account_created: "Creaste tu cuenta en Ritual",
        artists_selected: "Elegí tus 3 artistas favoritos",
        first_show: "Marcá tu primer show con \"Fui\" o agregá uno",
        first_talon: "Mirá tu primer talón en el Archivo",
        stats_explored: "Explorá tus estadísticas y logros",
      },
    },
    hints: {
      dismiss: "Entendido",
      archive_talon: "Cada show al que fuiste genera un talón coleccionable en tu Archivo.",
      stats_logros: "Acá ves tus métricas en vivo: shows, artistas, ciudades y logros desbloqueados.",
      agenda_upcoming: "Guardá próximos recitales para tenerlos a mano y recibir recordatorios.",
    },
    emptyStates: {
      archiveTitle: "Todavía no tenés talones en tu archivo",
      archiveBody: "Cada show que marcás con \"Fui\" genera su talón coleccionable.",
      archiveCta: "Marcar mi primer show",
      statsTitle: "Tus estadísticas te están esperando",
      statsBody: "Marcá tu primer recital para ver artistas, ciudades y logros.",
      statsCta: "Sumar primer show",
      agendaTitle: "Tu agenda está vacía",
      agendaBody: "Guardá próximos recitales para tenerlos siempre a mano.",
      agendaCta: "Agregar próximo show",
    },
  },
} as const;

type DeepStringify<T> = {
  [K in keyof T]: T[K] extends string ? string : DeepStringify<T[K]>;
};

export type Dictionary = DeepStringify<typeof esAR>;
