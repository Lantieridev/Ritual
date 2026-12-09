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
} as const;

type DeepStringify<T> = {
  [K in keyof T]: T[K] extends string ? string : DeepStringify<T[K]>;
};

export type Dictionary = DeepStringify<typeof esAR>;
