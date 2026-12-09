import { DEFAULT_LOCALE, type Locale } from "../types";
import { en } from "./en";
import { esAR, type Dictionary } from "./es-AR";

export type { Dictionary };

export const dictionaries: Record<Locale, Dictionary> = {
  "es-AR": esAR,
  en,
};

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale] ?? dictionaries[DEFAULT_LOCALE];
}

export function interpolate(
  template: string,
  params?: Record<string, string | number>
): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in params ? String(params[key]) : `{${key}}`
  );
}
