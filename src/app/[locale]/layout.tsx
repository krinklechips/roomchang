import type { Metadata, Viewport } from "next";
import { Battambang, Noto_Sans_SC } from "next/font/google";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import type { AbstractIntlMessages } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { CookieConsentProvider } from "@/components/site/consent-banner";
import { routing, LOCALE_TO_LANG, PUBLIC_LOCALES } from "@/i18n/routing";
import { CmsPreviewInteractionGuard } from "@/components/site/cms-preview-interaction-guard";
import { SiteNavigationProvider } from "@/components/site/site-navigation";
import { BRANCHES } from "@/lib/branches";
import { getPayloadTechnologyMenu } from "@/lib/payload-source";
import { announcementFromMessages } from "@/lib/announcement";
import { siteSettingsFromMessages } from "@/lib/site-settings";
import { getSiteSettings } from "@/lib/site-settings.server";
import "../globals.css";

// ─────────────────────────────────────────────────────────────────────────────
// This is the ROOT layout (there is intentionally NO src/app/layout.tsx).
// It lives inside [locale] so the locale comes from params — the previous root
// layout called getLocale(), a request-header API that forced EVERY route into
// dynamic rendering (zero prerendered pages, ~2s TTFB on each visit). With the
// locale from params + setRequestLocale, all ISR pages (revalidate = 60)
// actually prerender and serve from the CDN. next-intl documents this exact
// structure for static rendering. global-error.tsx renders its own <html>.
// ─────────────────────────────────────────────────────────────────────────────

// Khmer webfont (the web version of Khmer OS Battambang). Self-hosted by
// next/font; preload disabled so it only downloads on Khmer (/kh) pages.
// Exposed as --font-khmer and applied to :lang(km) in globals.css.
const battambang = Battambang({
  subsets: ["khmer"],
  weight: ["400", "700"],
  variable: "--font-khmer",
  display: "swap",
  preload: false,
});

// Simplified-Chinese webfont (Noto Sans SC). Self-hosted by next/font; preload
// disabled so it only downloads on Chinese (/cn) pages. Exposed as
// --font-chinese and applied to :lang(zh) in globals.css.
const notoSansSC = Noto_Sans_SC({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-chinese",
  display: "swap",
  preload: false,
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

const SITE = "https://www.roomchang.com";

/**
 * Unlisted locales (content under review, e.g. /kh) are noindexed so search
 * engines don't surface half-reviewed pages — but the routes stay live for
 * the private review link. Page-level generateMetadata (titles etc.) merges
 * on top; robots comes from here.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const settings = await getSiteSettings(locale);
  const metadata: Metadata = {
    metadataBase: new URL(SITE),
    title: settings.metadataTitle,
    description: settings.metadataDescription,
    openGraph: {
      type: "website",
      siteName: settings.metadataOpenGraphSiteName,
      locale: "en_US",
      images: [
        {
          url: settings.socialSharingImage,
          width: 1200,
          height: 630,
          alt: settings.metadataImageAlt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      site: settings.metadataTwitterSite,
    },
  };
  if (!PUBLIC_LOCALES.has(locale)) {
    return { ...metadata, robots: { index: false, follow: false } };
  }
  return metadata;
}

const DAY: Record<string, string> = {
  Mon: "Mo", Tue: "Tu", Wed: "We", Thu: "Th", Fri: "Fr", Sat: "Sa", Sun: "Su",
};

/** "Mon–Sat 08:00–17:30" → ["Mo-Sa 08:00-17:30"] (schema.org openingHours) */
function toSchemaHours(hours: string): string[] {
  const m = hours.match(/(\w{3})[–-](\w{3})\s+([\d:]+)[–-]([\d:]+)/);
  if (!m || !DAY[m[1]] || !DAY[m[2]]) return [];
  return [`${DAY[m[1]]}-${DAY[m[2]]} ${m[3]}-${m[4]}`];
}

/** One schema.org Dentist node per branch, built from the single source of truth. */
const branchNodes = BRANCHES.map((b) => {
  const [lat, lng] = b.coords.split(",").map(Number);
  return {
    "@type": "Dentist",
    "@id": `${SITE}/#branch-${b.slug}`,
    name: `Roomchang Dental Hospital — ${b.shortName}`,
    parentOrganization: { "@id": `${SITE}/#organization` },
    url: `${SITE}/en/about/branches/${b.slug}`,
    telephone: b.phone,
    priceRange: "$$",
    address: {
      "@type": "PostalAddress",
      streetAddress: b.address,
      addressLocality: "Phnom Penh",
      addressCountry: "KH",
    },
    geo: { "@type": "GeoCoordinates", latitude: lat, longitude: lng },
    ...(b.mapPlaceUrl ? { hasMap: b.mapPlaceUrl } : {}),
    openingHours: toSchemaHours(b.hours),
  };
});

const siteJsonLd = (settings: Record<string, string>) => ({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": ["Dentist", "MedicalBusiness", "MedicalOrganization"],
      "@id": `${SITE}/#organization`,
      name: "Roomchang Dental Hospital",
      alternateName: "Roomchang Dental & Aesthetic Hospital",
      url: `${SITE}/`,
      logo: new URL(settings.brandLogoImage, SITE).href,
      image: new URL(settings.socialSharingImage, SITE).href,
      description:
        "Cambodia's leading dental hospital and a top destination for dental tourism in Asia. Founded in 1996, ISO 9001:2015 certified, with 5 branches in Phnom Penh and internationally trained specialists.",
      slogan: "The best quality dental group practice for your choice",
      foundingDate: "1996",
      telephone: "+855 69 811 338",
      email: "contact@roomchang.com",
      priceRange: "$$",
      currenciesAccepted: "USD, KHR",
      address: {
        "@type": "PostalAddress",
        streetAddress: "No. 4, Street 184, Sangkat Phsar Thmey 3, Khan Daun Penh",
        addressLocality: "Phnom Penh",
        postalCode: "120203",
        addressCountry: "KH",
      },
      geo: { "@type": "GeoCoordinates", latitude: 11.5631748, longitude: 104.9255864 },
      openingHours: ["Mo-Sa 08:00-17:30"],
      areaServed: [
        "Cambodia", "Australia", "United States", "United Kingdom",
        "New Zealand", "Singapore", "Japan", "China",
      ].map((name) => ({ "@type": "Country", name })),
      availableLanguage: ["English", "Khmer", "Chinese", "Japanese", "French", "German"].map(
        (name) => ({ "@type": "Language", name }),
      ),
      medicalSpecialty: ["Dentistry", "Oral Surgery", "Orthodontics", "Implantology", "Cosmetic Dentistry"],
      knowsAbout: [
        "Dental implants", "All-on-4 dental implants", "Full-mouth reconstruction",
        "Cosmetic dentistry", "Dental veneers", "Teeth whitening", "Orthodontics",
        "Invisalign", "Dental crowns and bridges", "Oral surgery",
        "Pediatric dentistry", "Dental tourism",
      ],
      hasCertification: {
        "@type": "Certification",
        name: "ISO 9001:2015 (Quality Management System)",
        issuedBy: { "@type": "Organization", name: "Bureau Veritas (UKAS Accreditation)" },
      },
      memberOf: {
        "@type": "Organization",
        name: "EuroCham Cambodia",
        url: "https://eurocham-cambodia.org/",
      },
      contactPoint: [
        {
          "@type": "ContactPoint",
          telephone: "+855 69 811 338",
          contactType: "customer service",
          areaServed: "KH",
          availableLanguage: ["English", "Khmer", "Chinese", "Japanese"],
        },
        {
          "@type": "ContactPoint",
          telephone: "+855 11 811 338",
          contactType: "emergency",
          availableLanguage: ["English", "Khmer"],
        },
      ],
      sameAs: [
        "https://www.facebook.com/roomchangdental",
        "https://www.instagram.com/roomchangdental",
        "https://www.youtube.com/roomchang",
        "https://telegram.me/roomchang",
      ],
      department: branchNodes.map((b) => ({ "@id": b["@id"] })),
    },
    {
      "@type": "WebSite",
      "@id": `${SITE}/#website`,
      url: `${SITE}/`,
      name: "Roomchang Dental Hospital",
      publisher: { "@id": `${SITE}/#organization` },
      inLanguage: ["en", "km", "zh"],
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE}/#faq`,
      mainEntity: [
        {
          q: "Where is Roomchang Dental Hospital located?",
          a: "Roomchang Dental Hospital is in Phnom Penh, Cambodia, with five branches. The main hospital is at No. 4, Street 184, Sangkat Phsar Thmey 3, Khan Daun Penh, Phnom Penh.",
        },
        {
          q: "How much can international patients save on dental treatment at Roomchang?",
          a: "International patients typically save 60–80% compared with prices in the US, Australia, and Europe, while receiving care from internationally trained dentists using internationally sourced implants and materials.",
        },
        {
          q: "Is Roomchang Dental Hospital accredited?",
          a: "Yes. Roomchang holds ISO 9001:2015 certification (UKAS accreditation via Bureau Veritas), re-certified six times. It is also a member of EuroCham Cambodia.",
        },
        {
          q: "What languages does the Roomchang team speak?",
          a: "Our team serves patients in English, Khmer, Chinese, and Japanese. One of our dentists speaks French, and one speaks German.",
        },
        {
          q: "Does Roomchang offer dental implants and All-on-4?",
          a: "Yes. Roomchang provides single and multiple dental implants, All-on-4 and All-on-6 full-arch reconstruction, and full-mouth reconstruction, performed by internationally trained implantologists.",
        },
        {
          q: "How do I book an appointment or get a free treatment plan?",
          a: "Email contact@roomchang.com, call +855 23 211 338, or use the contact page at roomchang.com/en/contact. International patients can request a free preliminary treatment plan by sending dental records, X-rays, or photos.",
        },
        {
          q: "Does Roomchang have emergency dental services?",
          a: "Yes. A 24/7 dental emergency line is available at +855 11 811 338.",
        },
      ].map(({ q, a }) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    },
    ...branchNodes,
  ],
});

/**
 * Namespaces needed by CLIENT components (files with "use client" that call
 * useTranslations). Server components use getTranslations and never need
 * messages in the browser. Passing getMessages() wholesale serialized the
 * ENTIRE ~1200-key catalog (~79KB) into every page's HTML — this pick list
 * keeps the flight payload to just what hydration actually reads.
 *
 * When adding useTranslations("x") to a "use client" component, add "x" here —
 * otherwise the browser renders the raw key path (loud, but broken).
 * NOTE: "chatbot" was removed when Roomy was hidden (site-shell.tsx) — re-add
 * it here if the <Chatbot /> integration is re-enabled.
 */
const CLIENT_MESSAGE_NAMESPACES = [
  "errorPage",
  "contactForm",
  "blocks",
  "datePicker",
  "zoomableImage",
  "aboutTimeline",
  "homeTestimonials",
  "heroSlideshow",
  "checklistForm",
  "doctorGrid",
  "clinicalResultsGrid",
  "communityGallery",
  "header",
  "nav",
  "floatingContact",
  "languageSwitcher",
  "mobileNav",
  "consent",
  "siteSettings",
];

function pickClientMessages(messages: AbstractIntlMessages): AbstractIntlMessages {
  return Object.fromEntries(
    CLIENT_MESSAGE_NAMESPACES.filter((ns) => ns in messages).map((ns) => [ns, messages[ns]]),
  );
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const [catalog, technologyLinks] = await Promise.all([getMessages(), getPayloadTechnologyMenu(locale)]);
  const messages = pickClientMessages(catalog);
  const announcement = announcementFromMessages(catalog);
  const settings = siteSettingsFromMessages(catalog);
  const payloadLiveRefresh =
    process.env.CONTENT_SOURCE === "payload"
      ? await import("@/components/site/payload-live-refresh")
      : null;
  const PayloadLiveRefresh = payloadLiveRefresh?.PayloadLiveRefresh;

  return (
    <html
      lang={LOCALE_TO_LANG[locale] ?? locale}
      className={`h-full scroll-smooth antialiased ${battambang.variable} ${notoSansSC.variable}`}
    >
      <body className="min-h-full flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd(settings)).replace(/</g, "\\u003c") }}
        />
        <CmsPreviewInteractionGuard />
        <NextIntlClientProvider locale={locale} messages={messages}>
          {PayloadLiveRefresh ? (
            <PayloadLiveRefresh serverURL={process.env.PAYLOAD_API_URL || "http://localhost:3100"} />
          ) : null}
          <SiteNavigationProvider technologyLinks={technologyLinks}>
            <CookieConsentProvider announcement={announcement}>{children}</CookieConsentProvider>
          </SiteNavigationProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}
