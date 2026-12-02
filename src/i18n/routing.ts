import { defineRouting } from "next-intl/routing";

// URL path segments use country-style codes visitors recognise (KH / CN).
// Internally we keep the ISO 639 language codes (km / zh) for the message files,
// the content_translations table, <html lang>, and hreflang — so SEO stays
// correct and the existing DB translations keep matching. LOCALE_TO_LANG bridges
// the URL segment → language code.
export const routing = defineRouting({
  locales: ["en", "kh", "cn"],
  defaultLocale: "en",
  // No NEXT_LOCALE cookie: a Set-Cookie header on every page made Vercel treat
  // ALL responses as uncacheable (cache-control: no-store, x-vercel-cache: MISS
  // on every request), defeating ISR — every visitor paid a full server render
  // (~2s TTFB). The locale is always in the URL (localePrefix "always"), so the
  // cookie only ever influenced the bare "/" redirect; accept-language handles
  // that case fine.
  localeCookie: false,
});

export const LOCALE_TO_LANG: Record<string, string> = {
  en: "en",
  kh: "km",
  cn: "zh",
};

/**
 * Locales whose content is released publicly. Other configured locales remain
 * routable for review, but show "Soon" in the menu and are excluded from
 * indexing and sitemap alternates. Add a reviewed locale here to launch it.
 */
export const PUBLIC_LOCALES = new Set<string>(["en", "kh", "cn"]);

/** Warranty terms are deliberately maintained in English with an English canonical. */
export function getIndexableLocales(path: string): string[] {
  return routing.locales.filter((locale) =>
    PUBLIC_LOCALES.has(locale) && (path !== "/pricing/warranty" || locale === "en"),
  );
}
