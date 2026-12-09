"use client";

import {
  interpolate,
  useDictionary,
  useLocale,
  useSetLocale,
  type Locale,
} from "@/src/core/i18n";

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const locale = useLocale();
  const setLocale = useSetLocale();
  const dict = useDictionary();

  const options: { value: Locale; label: string; name: string }[] = [
    { value: "es-AR", label: "ES", name: dict.common.spanish },
    { value: "en", label: "EN", name: dict.common.english },
  ];

  return (
    <div
      role="group"
      aria-label={dict.common.language}
      className={`inline-flex items-center border-2 border-ink bg-paper font-mono text-[11px] font-bold uppercase tracking-wider ${className}`}
    >
      {options.map((opt) => {
        const active = locale === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => setLocale(opt.value)}
            aria-pressed={active}
            aria-label={interpolate(dict.common.switchToLanguage, {
              language: opt.name,
            })}
            className={`px-2 py-1 transition-colors cursor-pointer ${
              active
                ? "bg-ink text-paper"
                : "text-ink/70 hover:text-ink hover:bg-surface-2"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
