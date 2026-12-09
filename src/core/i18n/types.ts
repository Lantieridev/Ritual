export const SUPPORTED_LOCALES = ["es-AR", "en"] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "es-AR";

export const LOCALE_COOKIE = "ritual_locale";

export function isSupportedLocale(value: string | undefined | null): value is Locale {
  return value === "es-AR" || value === "en";
}

/**
 * Resolves a supported locale from an Accept-Language header.
 * Defaults to `es-AR` unless an English preference appears first.
 */
export function resolveLocaleFromAcceptLanguage(header: string | null | undefined): Locale {
  if (!header) return DEFAULT_LOCALE;
  const parts = header.split(",").map((part) => part.trim().toLowerCase());
  for (const part of parts) {
    const lang = part.split(";")[0]?.trim();
    if (!lang) continue;
    if (lang === "es" || lang.startsWith("es-")) return "es-AR";
    if (lang === "en" || lang.startsWith("en-")) return "en";
  }
  return DEFAULT_LOCALE;
}
