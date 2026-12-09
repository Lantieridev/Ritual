# 0007 — Arquitectura bilingüe (es-AR / en)

**Estado:** Aceptada  
**Fecha:** 2026-12-09

## Contexto

RITUAL nació en español rioplatense (`es-AR`), con textos embebidos directamente en componentes Server y Client, rutas en español (`/agenda`, `/buscar`, `/coleccion`, `/vos`, `/modo-recital`) y formateo local de fechas y moneda. Se requiere soportar **español (`es-AR`, por defecto) e inglés (`en`)** manteniendo intacto el copy en español y ofreciendo una traducción natural en inglés.

## Decisión

### 1. Enfoque de i18n: diccionarios tipados propios (`src/core/i18n/`)

Se adopta un módulo propio liviano con diccionarios TypeScript (`es-AR` y `en`), en lugar de agregar `next-intl` u otra librería externa:

- **Server Components:** `getLocale()` lee la cookie `ritual_locale` y luego el header `Accept-Language` (usando `cookies()` y `headers()` de `next/headers`). `getTranslations(namespace?)` devuelve un helper `t(key, params?)` tipado.
- **Client Components:** `I18nProvider` en `app/layout.tsx` recibe el `locale` resuelto en el servidor y expone `useTranslations(namespace?)` y `useLocale()`.
- **Por qué no `next-intl`:** Cero dependencias nuevas en el bundle, tipado estricto de claves en compile-time (si falta una clave o se escribe mal, TypeScript falla) y cero fricción en tests unitarios con Vitest.

### 2. Estrategia de URL: cookie-only (sin prefijo `/en`)

No se agrega prefijo de idioma en la URL (`/en/...`):

- **Compatibilidad y links existentes:** Todas las rutas actuales (`/agenda`, `/buscar`, `/coleccion`, `/events/[id]`, shortcuts de PWA, links compartidos) siguen funcionando sin redirects ni duplicación de rutas en `app/`.
- **Simplicidad en `proxy.ts`:** El middleware de sesión/MFA de Supabase no necesita reescribir ni excluir prefijos de locale.
- **Tradeoff SEO:** Google indexa la URL canónica en `es-AR` (idioma principal del producto). `<html lang={locale}>` se actualiza dinámicamente en cada request.

### 3. Detección y persistencia de locale

Orden de precedencia:
1. Cookie `ritual_locale` (`es-AR` | `en`), actualizada desde el selector de idioma en **Footer** y **Perfil/Configuración** (y sincronizable con preferencia de usuario).
2. Header `Accept-Language`: si comienza con `en`, se resuelve `en`.
3. Default: `es-AR`.

### 4. Formateo de fechas, números y moneda

Se centralizan helpers sobre `Intl.DateTimeFormat` e `Intl.NumberFormat` parametrizados por `locale` (`es-AR` vs `en-US`), evitando `toLocaleDateString('es-AR')` hardcodeado en componentes.

### 5. Calidad y CI

- Script `scripts/check-i18n-keys.mjs` (ejecutado en CI) que verifica paridad exacta de claves entre `es-AR` y `en`.
- Tests unitarios por área renderizando en ambos locales (`es-AR` y `en`).

## Consecuencias

- **Positivas:** Migración incremental por área (PRs chicos de ≤400 líneas), cero impacto en rutas existentes, type-safety total en claves de traducción.
- **Negativas / Tradeoffs:** Sin URLs diferenciadas por idioma para SEO en inglés; si en el futuro se necesitara SEO multi-idioma por URL, los diccionarios y helpers de `src/core/i18n/` se reutilizan sin cambios.
