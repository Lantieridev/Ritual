"use client";

import { useDictionary } from '@/src/core/i18n'

export const SKIP_TARGET_ID = 'content'

/** Keyboard users jump past the navigation (WCAG 2.4.1). Visible only while focused. */
export function SkipLink() {
  const dict = useDictionary()
  return (
    <a
      href={`#${SKIP_TARGET_ID}`}
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-ritual-red focus:px-4 focus:py-3 focus:font-label focus:text-xs focus:uppercase focus:text-ritual-bone"
    >
      {dict.layout.skipToContent}
    </a>
  )
}
