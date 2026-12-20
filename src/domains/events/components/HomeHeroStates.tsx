/*
 * Los cuatro estados de Hoy que no tienen show por delante — portados del
 * prototipo mobile (Ritual Mobile.dc.html: hoyManana, hoyPasado, hoyVacio,
 * hoySinSesion). Mobile-first; en desktop se estiran a pantalla completa y la
 * acción principal vuelve al flujo, porque ahí no hay talón fijo abajo.
 *
 * Donde el copy del prototipo afirmaba algo que Ritual todavía no sabe
 * ("lo más fuerte de la semana", "queda cargado con la fecha y la sede"), se
 * dijo lo que sí es cierto: el propio diseño pide no fingir personalización.
 */

export { HeroTag, HeroTicketColumn } from './home-hero/shared'
export { MorningAfterHero, PastOnlyHero } from './home-hero/ReturningHeroes'
export { FirstTimeHero } from './home-hero/FirstTimeHero'
export { GuestHero, InterestedOnlyHero, guestTitleSize } from './home-hero/GuestHeroes'
export { RecentSeenList, TonightMeta, TonightMobileHero } from './home-hero/TonightHero'
