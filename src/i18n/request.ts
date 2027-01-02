import { cache } from "react";
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { getPayloadWebsiteText, isPayloadSource } from "@/lib/payload-source";
import { isProductionContent } from "@/lib/cms-channel";
import { overlayWebsiteText, PRICING_SAVINGS_DEFAULT, selectWebsiteTextDocuments, withLegalMetadataDefaults } from "@/lib/website-text";
import { ANNOUNCEMENT_DEFAULTS } from "@/lib/announcement";
import { SITE_SETTINGS_DEFAULTS } from "@/lib/site-settings";
import { WARRANTY_TEXT_DEFAULTS } from "@/lib/warranty-content";
import { PUBLICATIONS_REQUEST_HEADER, publicationsHtmlCacheEnabled } from "@/lib/publications-cache";
import { routing, LOCALE_TO_LANG } from "./routing";

// Static imports — NOT a dynamic `import(\`../../messages/${locale}.json\`)`.
// The template-literal dynamic import compiled each locale to its own chunk,
// which Vercel's serverless tracing failed to bundle into dynamically-rendered
// functions (e.g. the 404 page) — causing "Failed to load external" → 500.
// Importing all three statically bundles them into every i18n function.
import en from "../../messages/en.json";
import zh from "../../messages/zh.json";
import km from "../../messages/km.json";

const MESSAGES: Record<string, Record<string, unknown>> = Object.fromEntries(
  Object.entries({ en, zh, km }).map(([language, catalogue]) => [language, withLegalMetadataDefaults({
    ...catalogue,
    pricing: { ...catalogue.pricing, stat: { ...catalogue.pricing.stat, savingsValue: PRICING_SAVINGS_DEFAULT } },
    consent: en.consent,
    announcement: { ...catalogue.announcement, ...ANNOUNCEMENT_DEFAULTS },
    siteSettings: SITE_SETTINGS_DEFAULTS,
    warrantyPage: WARRANTY_TEXT_DEFAULTS,
  })]),
);

// Explicit and implicit next-intl locale lookups can share this read within a render.
const getOptionalWebsiteText = cache(async (locale: string, cachePublished: boolean): Promise<unknown[]> => {
  try {
    return await getPayloadWebsiteText(locale, { cachePublished });
  } catch (error) {
    // Website Text alone is optional; required CMS readers still fail loudly.
    unstable_rethrow(error);
    return [];
  }
});

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;

  let messages = MESSAGES[LOCALE_TO_LANG[locale] ?? locale];
  if (isPayloadSource()) {
    try {
      let cachePublished = false;
      // Released pages regenerate without an HTTP request. Inspecting headers
      // there throws DYNAMIC_SERVER_USAGE and leaves the old ISR page in place.
      if (!isProductionContent()) {
        const requestHeaders = await headers();
        // The dedicated static Publications render has no request headers.
        cachePublished = requestHeaders.get(PUBLICATIONS_REQUEST_HEADER) === "1" ||
          (publicationsHtmlCacheEnabled() && requestHeaders.keys().next().done === true);
      }
      const [localDocs, englishDocs] = await Promise.all([
        getOptionalWebsiteText(locale, cachePublished),
        locale === "en" ? [] : getOptionalWebsiteText("en", cachePublished),
      ]);
      messages = overlayWebsiteText(messages, selectWebsiteTextDocuments(localDocs, englishDocs, locale));
    } catch (error) {
      // Website Text alone is optional; required CMS readers still fail loudly.
      unstable_rethrow(error);
    }
  }

  return {
    locale,
    messages,
  };
});
