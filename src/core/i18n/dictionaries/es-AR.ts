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
      agenda: "Agenda",
      buscar: "Buscar",
      coleccion: "Colección",
      vos: "Vos",
      notifications: "Notificaciones",
      notificationsAria: "Notificaciones",
      newShow: "Nuevo show",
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
      badge: "MODO DEMO",
      message: "Estás navegando con la cuenta demo.",
      exit: "Salir del demo",
    },
  },
} as const;

type DeepStringify<T> = {
  [K in keyof T]: T[K] extends string ? string : DeepStringify<T[K]>;
};

export type Dictionary = DeepStringify<typeof esAR>;
