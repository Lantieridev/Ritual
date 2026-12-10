import Link from "next/link";
import { DemoLoginButton } from "@/src/domains/auth/components/DemoLoginButton";

interface GuestValuePropProps {
  locale: "es" | "en";
  demoLogin?: boolean;
}

const COPY = {
  es: {
    eyebrow: "TU DIARIO DE RECITALES",
    headline: "TU HISTORIA EN VIVO, ORDENADA.",
    subheadline:
      "Guardá tus entradas, seguí tus gastos, armá tu agenda de shows y generá tu Wrapped anual.",
    primaryCta: "Crear cuenta",
    features: [
      {
        tag: "01 · ENTRADAS",
        title: "Archivo de entradas",
        desc: "Cada recital al que fuiste con su fecha, sede, sector y recuerdos.",
      },
      {
        tag: "02 · STATS",
        title: "Números y gastos",
        desc: "Ranking de bandas, sedes más visitadas y presupuesto por show.",
      },
      {
        tag: "03 · WRAPPED",
        title: "Wrapped anual",
        desc: "Placas listas para compartir con tu resumen del año en vivo.",
      },
      {
        tag: "04 · SHOW",
        title: "Modo recital",
        desc: "Horarios de bandas, setlists y notas rápidas durante el show.",
      },
    ],
  },
  en: {
    eyebrow: "YOUR CONCERT LOGBOOK",
    headline: "YOUR LIVE MUSIC STORY, ORGANIZED.",
    subheadline:
      "Archive your ticket stubs, track concert expenses, plan upcoming shows, and generate your annual Wrapped.",
    primaryCta: "Create account",
    features: [
      {
        tag: "01 · STUBS",
        title: "Ticket-stub archive",
        desc: "Every show you attended with date, venue, section, and memories.",
      },
      {
        tag: "02 · STATS",
        title: "Stats & expenses",
        desc: "Top artists, most-visited venues, and per-show spending.",
      },
      {
        tag: "03 · WRAPPED",
        title: "Annual Wrapped",
        desc: "Shareable story cards summarizing your year in live music.",
      },
      {
        tag: "04 · LIVE",
        title: "Concert mode",
        desc: "Set times, lineups, and quick notes while you are at the venue.",
      },
    ],
  },
} as const;

export function GuestValueProp({ locale, demoLogin = false }: GuestValuePropProps) {
  const t = COPY[locale];

  return (
    <section
      aria-label={t.eyebrow}
      className="border-b border-ritual-border-subtle bg-ritual-bg"
    >
      <div className="max-w-5xl mx-auto px-6 md:px-10 py-12 md:py-16">
        <p className="font-label text-ritual-micro tracking-[0.22em] uppercase text-ritual-red mb-3">
          {t.eyebrow}
        </p>
        <h1 className="font-display text-4xl md:text-6xl uppercase tracking-tight text-ritual-white leading-[0.95] mb-4">
          {t.headline}
        </h1>
        <p className="font-body text-base md:text-lg text-ritual-gray-text max-w-2xl mb-8">
          {t.subheadline}
        </p>

        <div className="flex flex-wrap items-center gap-3 mb-12">
          <Link
            href="/login"
            className="inline-flex items-center justify-center bg-ritual-red px-6 py-3 font-label text-xs tracking-[0.16em] uppercase text-ritual-white hover:opacity-90 transition-opacity"
          >
            {t.primaryCta}
          </Link>
          {demoLogin && (
            <div className="w-auto">
              <DemoLoginButton variant="panel" />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {t.features.map((f) => (
            <div
              key={f.tag}
              className="border border-ritual-border bg-ritual-panel p-5 flex flex-col gap-2"
            >
              <span className="font-label text-ritual-micro tracking-[0.16em] uppercase text-ritual-red">
                {f.tag}
              </span>
              <h2 className="font-figure text-lg text-ritual-white">
                {f.title}
              </h2>
              <p className="font-body text-sm text-ritual-gray-text leading-relaxed">
                {f.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
